import os
import glob
import time
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader
from torchvision import transforms, models
from PIL import Image

# Configuration
DATA_DIR = os.path.join(os.path.dirname(__file__), "data", "dataset", "radios")
BATCH_SIZE = 8
EPOCHS = 5
LEARNING_RATE = 0.001
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

print(f"[*] Utilisation du device : {DEVICE}")

# Vérification du dossier Dataset
if not os.path.exists(DATA_DIR) or len(glob.glob(f"{DATA_DIR}/*.*")) == 0:
    print(f"[!] Erreur: Aucun dataset trouvé dans {DATA_DIR}.")
    print("Mettez vos images (radios, IRM) ainsi que les JSON générés par l'App dans ce dossier.")
    # Fallback to creating a dummy directory structure so the script runs without failing initially
    os.makedirs(DATA_DIR, exist_ok=True)
    print("[*] Dossier créé. Le script va s'arrêter.")
    exit(1)

# --------------
# 1. Dataset Pytorch
# --------------
class MedicalImageDataset(Dataset):
    def __init__(self, data_dir, transform=None):
        self.data_dir = data_dir
        self.transform = transform
        self.image_paths = []
        self.labels = []
        self.classes = []

        # Parcourir le dossier (il faut structurer ou utiliser les .json)
        # Ici on utilise une structure simple par dossier : data_dir/ClasseName/image.jpg
        for class_name in os.listdir(data_dir):
            class_path = os.path.join(data_dir, class_name)
            if os.path.isdir(class_path):
                self.classes.append(class_name)

        self.classes.sort()
        self.class_to_idx = {cls_name: i for i, cls_name in enumerate(self.classes)}

        for class_name in self.classes:
            class_path = os.path.join(data_dir, class_name)
            for img_name in os.listdir(class_path):
                if img_name.lower().endswith(('.png', '.jpg', '.jpeg')):
                    self.image_paths.append(os.path.join(class_path, img_name))
                    self.labels.append(self.class_to_idx[class_name])
                    
        if len(self.image_paths) == 0:
            print("[!] Aucune image trouvée. Organisez vos données : data/dataset/radios/<Classe>/image.jpg")
            exit(1)

    def __len__(self):
        return len(self.image_paths)

    def __getitem__(self, idx):
        img_path = self.image_paths[idx]
        image = Image.open(img_path).convert("RGB")
        label = self.labels[idx]

        if self.transform:
            image = self.transform(image)
        return image, label

# Transformateurs d'image
transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.RandomHorizontalFlip(),
    transforms.RandomRotation(10),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])

# Chargement
dataset = MedicalImageDataset(DATA_DIR, transform=transform)
train_size = int(0.8 * len(dataset))
val_size = len(dataset) - train_size
train_dataset, val_dataset = torch.utils.data.random_split(dataset, [train_size, val_size])

train_loader = DataLoader(train_dataset, batch_size=BATCH_SIZE, shuffle=True)
val_loader = DataLoader(val_dataset, batch_size=BATCH_SIZE, shuffle=False)

print(f"[*] Dataset chargé : {len(dataset)} images réparties en {len(dataset.classes)} classes.")
print(f"[*] Train: {train_size} | Validation: {val_size}")

# --------------
# 2. Modèle (Transfer Learning: ResNet18)
# --------------
model = models.resnet18(weights=models.ResNet18_Weights.IMAGENET1K_V1)
num_ftrs = model.fc.in_features
model.fc = nn.Linear(num_ftrs, len(dataset.classes))
model = model.to(DEVICE)

criterion = nn.CrossEntropyLoss()
optimizer = optim.Adam(model.parameters(), lr=LEARNING_RATE)

# --------------
# 3. Entraînement
# --------------
print("\n[*] Début de l'entraînement...")
start_time = time.time()

for epoch in range(EPOCHS):
    model.train()
    running_loss = 0.0
    correct = 0
    total = 0

    for inputs, labels in train_loader:
        inputs, labels = inputs.to(DEVICE), labels.to(DEVICE)

        optimizer.zero_grad()
        outputs = model(inputs)
        loss = criterion(outputs, labels)
        loss.backward()
        optimizer.step()

        running_loss += loss.item()
        _, predicted = outputs.max(1)
        total += labels.size(0)
        correct += predicted.eq(labels).sum().item()

    train_acc = 100. * correct / total

    # Validation
    model.eval()
    val_loss = 0.0
    val_correct = 0
    val_total = 0
    with torch.no_grad():
        for inputs, labels in val_loader:
            inputs, labels = inputs.to(DEVICE), labels.to(DEVICE)
            outputs = model(inputs)
            loss = criterion(outputs, labels)

            val_loss += loss.item()
            _, predicted = outputs.max(1)
            val_total += labels.size(0)
            val_correct += predicted.eq(labels).sum().item()

    val_acc = 100. * val_correct / val_total if val_total > 0 else 0

    print(f"Epoch {epoch+1}/{EPOCHS} | "
          f"Train Loss: {running_loss/len(train_loader):.4f} "
          f"Acc: {train_acc:.2f}% | "
          f"Val Loss: {val_loss/len(val_loader) if val_loader else 0:.4f} "
          f"Val Acc: {val_acc:.2f}%")

duration = time.time() - start_time
print(f"\n[*] Entraînement terminé en {duration:.0f} secondes.")

# Sauvegarder le modèle
export_path = os.path.join(os.path.dirname(__file__), "medical_vision_model_v1.pth")
torch.save(model.state_dict(), export_path)
print(f"[*] Modèle sauvegardé sous : {export_path}")
print("[*] Le backend peut maintenant être lié pour charger ce modèle.")
