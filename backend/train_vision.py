"""
SinaDiag – Medical Vision CNN Training Pipeline (ResNet-18 Transfer Learning)
Expects labeled images under:
  <data_dir>/<class_name>/*.{jpg,jpeg,png,webp}
Defaults to backend/data/dataset/radios (populated manually or via POST /api/dataset/upload).

Outputs (into backend/data/ so runtime finds them cleanly):
  - medical_vision_model_v1.pth
  - medical_vision_classes.json
  - vision_metrics.json
"""

import argparse
from datetime import datetime, timezone
import json
import os
import random
import sys
import time
from typing import List, Tuple

import torch
import torch.nn as nn
import torch.optim as optim
from PIL import Image
from torch.utils.data import DataLoader, Dataset, Subset
from torchvision import models, transforms

ALLOWED_EXTENSIONS = (".png", ".jpg", ".jpeg", ".webp")
BASE_DIR = os.path.dirname(__file__)
DEFAULT_DATA_DIR = os.path.join(BASE_DIR, "data", "dataset", "radios")
DEFAULT_OUTPUT_DIR = os.path.join(BASE_DIR, "data")


def set_seed(seed: int) -> None:
    random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


class MedicalImageDataset(Dataset):
    """Directory-structured medical image dataset compatible with POST /api/dataset/upload."""

    def __init__(self, data_dir: str, transform=None):
        self.data_dir = data_dir
        self.transform = transform
        self.samples: List[Tuple[str, int]] = []
        self.classes: List[str] = []

        if not os.path.isdir(data_dir):
            return

        self.classes = sorted(
            entry for entry in os.listdir(data_dir)
            if os.path.isdir(os.path.join(data_dir, entry)) and not entry.startswith(".")
        )
        self.class_to_idx = {cls_name: i for i, cls_name in enumerate(self.classes)}

        for cls_name in self.classes:
            class_path = os.path.join(data_dir, cls_name)
            for fname in sorted(os.listdir(class_path)):
                if fname.lower().endswith(ALLOWED_EXTENSIONS):
                    self.samples.append((os.path.join(class_path, fname), self.class_to_idx[cls_name]))

    def __len__(self) -> int:
        return len(self.samples)

    def __getitem__(self, idx: int):
        img_path, label = self.samples[idx]
        image = Image.open(img_path).convert("RGB")
        if self.transform is not None:
            image = self.transform(image)
        return image, label


def build_transforms():
    train_tf = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.RandomHorizontalFlip(),
        transforms.RandomRotation(10),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])
    val_tf = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])
    return train_tf, val_tf


def train_vision(args: argparse.Namespace) -> None:
    set_seed(args.seed)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"[*] Device: {device}")

    train_tf, val_tf = build_transforms()
    base_dataset = MedicalImageDataset(args.data_dir, transform=None)

    if len(base_dataset.classes) < 2 or len(base_dataset) < 4:
        os.makedirs(args.data_dir, exist_ok=True)
        print(
            f"[!] Dataset insuffisant dans {args.data_dir} "
            f"(classes={len(base_dataset.classes)}, images={len(base_dataset)})."
        )
        print("Organisez vos images validées : <data_dir>/<Classe>/image.jpg (min 2 classes, >= 4 images).")
        sys.exit(1)

    indices = list(range(len(base_dataset)))
    random.Random(args.seed).shuffle(indices)
    split = max(1, min(len(indices) - 1, int(0.8 * len(indices))))
    train_indices, val_indices = indices[:split], indices[split:]

    train_ds = Subset(MedicalImageDataset(args.data_dir, transform=train_tf), train_indices)
    val_ds = Subset(MedicalImageDataset(args.data_dir, transform=val_tf), val_indices)

    train_loader = DataLoader(train_ds, batch_size=args.batch_size, shuffle=True)
    val_loader = DataLoader(val_ds, batch_size=args.batch_size, shuffle=False)

    print(f"[*] Dataset: {len(base_dataset)} images across {len(base_dataset.classes)} classes.")
    print(f"[*] Train: {len(train_ds)} | Validation: {len(val_ds)}")

    model = models.resnet18(weights=models.ResNet18_Weights.IMAGENET1K_V1)
    model.fc = nn.Linear(model.fc.in_features, len(base_dataset.classes))
    model = model.to(device)

    criterion = nn.CrossEntropyLoss()
    optimizer = optim.Adam(model.parameters(), lr=args.lr)

    start_time = time.time()
    best_val_acc = 0.0
    last_val_acc = 0.0

    for epoch in range(args.epochs):
        model.train()
        running_loss = 0.0
        correct = 0
        total = 0

        for inputs, labels in train_loader:
            inputs, labels = inputs.to(device), labels.to(device)
            optimizer.zero_grad()
            outputs = model(inputs)
            loss = criterion(outputs, labels)
            loss.backward()
            optimizer.step()

            running_loss += loss.item()
            _, predicted = outputs.max(1)
            total += labels.size(0)
            correct += predicted.eq(labels).sum().item()

        train_acc = 100.0 * correct / max(1, total)

        model.eval()
        val_loss = 0.0
        val_correct = 0
        val_total = 0
        with torch.no_grad():
            for inputs, labels in val_loader:
                inputs, labels = inputs.to(device), labels.to(device)
                outputs = model(inputs)
                loss = criterion(outputs, labels)
                val_loss += loss.item()
                _, predicted = outputs.max(1)
                val_total += labels.size(0)
                val_correct += predicted.eq(labels).sum().item()

        last_val_acc = 100.0 * val_correct / max(1, val_total)
        best_val_acc = max(best_val_acc, last_val_acc)
        print(
            f"Epoch {epoch + 1}/{args.epochs} | "
            f"Train Loss: {running_loss / max(1, len(train_loader)):.4f} Acc: {train_acc:.2f}% | "
            f"Val Loss: {val_loss / max(1, len(val_loader)):.4f} Acc: {last_val_acc:.2f}%"
        )

    duration = round(time.time() - start_time, 1)
    os.makedirs(args.output_dir, exist_ok=True)
    weights_path = os.path.join(args.output_dir, "medical_vision_model_v1.pth")
    classes_path = os.path.join(args.output_dir, "medical_vision_classes.json")
    metrics_path = os.path.join(args.output_dir, "vision_metrics.json")

    torch.save(model.state_dict(), weights_path)
    with open(classes_path, "w", encoding="utf-8") as f:
        json.dump(base_dataset.classes, f, ensure_ascii=False, indent=2)
    with open(metrics_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "architecture": "resnet18",
                "classes": base_dataset.classes,
                "total_images": len(base_dataset),
                "train_images": len(train_ds),
                "val_images": len(val_ds),
                "epochs": args.epochs,
                "final_val_accuracy": round(last_val_acc, 2),
                "best_val_accuracy": round(best_val_acc, 2),
                "duration_seconds": duration,
                "trained_at": datetime.now(timezone.utc).isoformat(),
            },
            f,
            ensure_ascii=False,
            indent=2,
        )

    print(f"[*] Weights saved -> {weights_path}")
    print(f"[*] Classes saved -> {classes_path}")
    print(f"[*] Metrics saved -> {metrics_path}")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Train SinaDiag Vision ResNet-18 classifier")
    parser.add_argument("--data-dir", default=DEFAULT_DATA_DIR, help="Path to class-labeled image folder")
    parser.add_argument("--output-dir", default=DEFAULT_OUTPUT_DIR, help="Directory to write model artifacts")
    parser.add_argument("--epochs", type=int, default=10)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--lr", type=float, default=1e-3)
    parser.add_argument("--seed", type=int, default=42)
    return parser.parse_args()


if __name__ == "__main__":
    train_vision(parse_args())
