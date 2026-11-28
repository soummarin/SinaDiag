import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../config/app_theme.dart';
import 'home_tab.dart';
import '../history/history_tab.dart';
import '../patients/patients_tab.dart';
import '../settings/settings_tab.dart';
// scanner_screen is used via router push('/scanner')

class MainShell extends ConsumerStatefulWidget {
  final Widget child;
  const MainShell({super.key, required this.child});

  @override
  ConsumerState<MainShell> createState() => _MainShellState();
}

class _MainShellState extends ConsumerState<MainShell> {
  int _currentIndex = 0;
  static const _tabs = [HomeTab(), PatientsTab(), HistoryTab(), SettingsTab()];

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      backgroundColor: theme.scaffoldBackgroundColor,
      body: _tabs[_currentIndex],

      // ── Floating Action Button (AI Diagnosis) ──────────────────────────────
      floatingActionButton: FloatingActionButton(
        onPressed: () => _showAiOptions(context),
        backgroundColor: AppTheme.accent,
        elevation: 8,
        shape: const CircleBorder(),
        child: const Icon(Icons.add_rounded, color: Colors.white, size: 32),
      ),
      floatingActionButtonLocation: FloatingActionButtonLocation.centerDocked,

      // ── Bottom Navigation ──────────────────────────────────────────────────
      bottomNavigationBar: BottomAppBar(
        color: theme.colorScheme.surface,
        shape: const CircularNotchedRectangle(),
        notchMargin: 8,
        elevation: 10,
        child: SizedBox(
          height: 60,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: [
              _NavItem(
                icon: Icons.home_rounded,
                isSelected: _currentIndex == 0,
                onTap: () => setState(() => _currentIndex = 0),
              ),
              _NavItem(
                icon: Icons.people_rounded,
                isSelected: _currentIndex == 1,
                onTap: () => setState(() => _currentIndex = 1),
              ),
              const SizedBox(width: 48), // Space for FAB
              _NavItem(
                icon: Icons.history_rounded,
                isSelected: _currentIndex == 2,
                onTap: () => setState(() => _currentIndex = 2),
              ),
              _NavItem(
                icon: Icons.settings_rounded,
                isSelected: _currentIndex == 3,
                onTap: () => setState(() => _currentIndex = 3),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _showAiOptions(BuildContext context) {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (ctx) => Container(
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: Theme.of(context).colorScheme.surface,
          borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const CircleAvatar(backgroundColor: AppTheme.primary, child: Icon(Icons.psychology_rounded, color: Colors.white)),
              title: const Text('Diagnostic IA', style: TextStyle(fontWeight: FontWeight.w700)),
              subtitle: const Text('Évaluer des symptômes'),
              onTap: () {
                Navigator.pop(ctx);
                context.push('/diagnosis');
              },
            ),
            const SizedBox(height: 12),
            ListTile(
              leading: const CircleAvatar(backgroundColor: AppTheme.accent, child: Icon(Icons.document_scanner_rounded, color: Colors.white)),
              title: const Text('Scanner Médical', style: TextStyle(fontWeight: FontWeight.w700)),
              subtitle: const Text('Analyser une image/radio'),
              onTap: () {
                Navigator.pop(ctx);
                // Instead of moving to an index, push it as a route since we removed the 5th tab
                context.push('/scanner');
              },
            ),
            const SizedBox(height: 12),
          ],
        ),
      ),
    );
  }
}

class _NavItem extends StatelessWidget {
  final IconData icon;
  final bool isSelected;
  final VoidCallback onTap;

  const _NavItem({
    required this.icon,
    required this.isSelected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
    
    return IconButton(
      onPressed: onTap,
      splashRadius: 28,
      icon: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        child: Icon(
          icon,
          size: 28,
          color: isSelected 
              ? AppTheme.primary 
              : (isDark ? Colors.white38 : AppTheme.textMuted),
        ),
      ),
    );
  }
}
