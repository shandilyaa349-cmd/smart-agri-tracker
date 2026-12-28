import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { brand, colors, spacing, typography } from '@ftw/ui-tokens';
import { Banner, BottomTabBar, LoadingState, StatusBadge, type TabDefinition } from './src/components/ui';
import { AppProvider, useApp } from './src/state/AppContext';
import { AuthScreen } from './src/screens/AuthScreen';
import { FarmerHomeScreen } from './src/screens/farmer/FarmerHomeScreen';
import { FarmerMyCropScreen } from './src/screens/farmer/FarmerMyCropScreen';
import { FarmerBuyersScreen } from './src/screens/farmer/FarmerBuyersScreen';
import { BuyerDiscoverScreen } from './src/screens/buyer/BuyerDiscoverScreen';
import { BuyerRequestsScreen } from './src/screens/buyer/BuyerRequestsScreen';
import { BuyerQuotesScreen } from './src/screens/buyer/BuyerQuotesScreen';
import { FpoMembersScreen } from './src/screens/fpo/FpoMembersScreen';
import { FpoLotsScreen } from './src/screens/fpo/FpoLotsScreen';
import { FpoOrdersScreen } from './src/screens/fpo/FpoOrdersScreen';
import { FpoLedgerScreen } from './src/screens/fpo/FpoLedgerScreen';
import { MessagesScreen } from './src/screens/shared/MessagesScreen';
import { ProfileScreen } from './src/screens/shared/ProfileScreen';
import { TradeToolsScreen } from './src/screens/shared/TradeToolsScreen';
import { NotificationsDisputesScreen } from './src/screens/shared/NotificationsDisputesScreen';

function AppShell() {
  const { mode, activeWorkspace, pendingDraftCount, toast, dismissToast, t } = useApp();
  const [activeTab, setActiveTab] = useState<string>('home');

  useEffect(() => {
    if (activeWorkspace === 'farmer') setActiveTab('home');
    else if (activeWorkspace === 'buyer') setActiveTab('discover');
    else setActiveTab('members');
  }, [activeWorkspace]);

  if (mode === 'loading') {
    return (
      <SafeAreaView style={styles.root}>
        <LoadingState message="Preparing Farmer-to-World..." />
      </SafeAreaView>
    );
  }

  if (mode === 'unauthenticated') {
    return (
      <SafeAreaView style={styles.root}>
        {toast ? (
          <View style={styles.toastWrap}>
            <Banner tone={toast.tone} title={toast.text} actionLabel="Dismiss" onAction={dismissToast} />
          </View>
        ) : null}
        <AuthScreen />
      </SafeAreaView>
    );
  }

  const tabs: TabDefinition[] =
    activeWorkspace === 'farmer'
      ? [
          { id: 'home', label: t('tab_home') },
          { id: 'crop', label: t('tab_crop'), badgeCount: pendingDraftCount },
          { id: 'buyers', label: t('tab_buyers') },
          { id: 'messages', label: t('tab_messages') },
          { id: 'profile', label: t('tab_profile') },
        ]
      : activeWorkspace === 'buyer'
        ? [
            { id: 'discover', label: t('tab_discover') },
            { id: 'requests', label: t('tab_requests') },
            { id: 'quotes', label: t('tab_quotes') },
            { id: 'messages', label: t('tab_messages') },
            { id: 'profile', label: t('tab_profile') },
          ]
        : [
            { id: 'members', label: t('tab_members') },
            { id: 'lots', label: t('tab_lots') },
            { id: 'orders', label: t('tab_orders') },
            { id: 'messages', label: t('tab_messages') },
            { id: 'ledger', label: t('tab_ledger') },
          ];

  const renderScreen = () => {
    if (activeTab === 'messages') return <MessagesScreen />;
    if (activeTab === 'profile') return <ProfileScreen />;
    if (activeTab === 'tools') {
      return (
        <TradeToolsScreen
          onClose={() =>
            setActiveTab(
              activeWorkspace === 'farmer' ? 'home' : activeWorkspace === 'buyer' ? 'discover' : 'members'
            )
          }
        />
      );
    }
    if (activeTab === 'alerts') {
      return (
        <NotificationsDisputesScreen
          onClose={() =>
            setActiveTab(
              activeWorkspace === 'farmer' ? 'home' : activeWorkspace === 'buyer' ? 'discover' : 'members'
            )
          }
        />
      );
    }

    if (activeWorkspace === 'farmer') {
      if (activeTab === 'crop') return <FarmerMyCropScreen />;
      if (activeTab === 'buyers') return <FarmerBuyersScreen />;
      return <FarmerHomeScreen onNavigateTab={setActiveTab} />;
    }
    if (activeWorkspace === 'buyer') {
      if (activeTab === 'requests') return <BuyerRequestsScreen />;
      if (activeTab === 'quotes') return <BuyerQuotesScreen />;
      return <BuyerDiscoverScreen onNavigateTab={setActiveTab} />;
    }
    if (activeTab === 'lots') return <FpoLotsScreen />;
    if (activeTab === 'orders') return <FpoOrdersScreen />;
    if (activeTab === 'ledger') return <FpoLedgerScreen />;
    return <FpoMembersScreen />;
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <View style={styles.topBar}>
        <View>
          <Text style={styles.topTitle}>{brand.workingTitle}</Text>
          <Text style={styles.topSub}>
            {activeWorkspace === 'farmer'
              ? t('ws_farmer')
              : activeWorkspace === 'buyer'
                ? t('ws_buyer')
                : t('ws_fpo')}
          </Text>
        </View>
        <View style={styles.topRight}>
          <StatusBadge
            label={mode === 'live' ? t('mode_live') : t('mode_offline')}
            tone={mode === 'live' ? 'success' : 'offline'}
          />
          {activeWorkspace === 'fpo' ? (
            <Text
              accessibilityRole="button"
              accessibilityLabel="Open Profile and Settings"
              onPress={() => setActiveTab('profile')}
              style={styles.profileShortcut}
            >
              {t('tab_profile')}
            </Text>
          ) : null}
        </View>
      </View>

      {toast ? (
        <View style={styles.toastWrap}>
          <Banner tone={toast.tone} title={toast.text} actionLabel="Dismiss" onAction={dismissToast} />
        </View>
      ) : null}

      <View style={styles.content}>{renderScreen()}</View>

      <SafeAreaView edges={['bottom']} style={styles.tabSafe}>
        <BottomTabBar tabs={tabs} activeTab={activeTab} onSelectTab={setActiveTab} />
      </SafeAreaView>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AppProvider>
        <AppShell />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.mistWhite,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surfaceWhite,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  topTitle: {
    fontSize: typography.fontSize.lg,
    fontWeight: typography.fontWeight.bold,
    color: colors.forestGreenDark,
  },
  topSub: {
    fontSize: typography.fontSize.xs,
    color: colors.inkSecondary,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  profileShortcut: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.semibold,
    color: colors.forestGreenDark,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  toastWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  content: {
    flex: 1,
  },
  tabSafe: {
    backgroundColor: colors.surfaceWhite,
  },
});
