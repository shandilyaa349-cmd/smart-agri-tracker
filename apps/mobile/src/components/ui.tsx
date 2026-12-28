import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import {
  colors,
  elevation,
  radii,
  spacing,
  statusStyles,
  touchTarget,
  typography,
  type StatusTone,
} from '@ftw/ui-tokens';

export function PrimaryButton(props: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
  large?: boolean;
}) {
  const { label, onPress, disabled, loading, style, accessibilityHint, large } = props;
  const isDisabled = Boolean(disabled || loading);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: Boolean(loading) }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryButton,
        large && styles.buttonLarge,
        pressed && !isDisabled && styles.primaryButtonPressed,
        isDisabled && styles.buttonDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#FFFFFF" size="small" />
      ) : (
        <Text style={[styles.primaryButtonText, isDisabled && styles.buttonDisabledText]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function SecondaryButton(props: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
  accessibilityHint?: string;
}) {
  const { label, onPress, disabled, style, compact, accessibilityHint } = props;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.secondaryButton,
        compact && styles.buttonCompact,
        pressed && !disabled && styles.secondaryButtonPressed,
        disabled && styles.secondaryButtonDisabled,
        style,
      ]}
    >
      <Text style={[styles.secondaryButtonText, compact && styles.buttonTextCompact]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function DangerButton(props: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { label, onPress, disabled, loading, style } = props;
  const isDisabled = Boolean(disabled || loading);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: Boolean(loading) }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.dangerButton,
        pressed && !isDisabled && styles.dangerButtonPressed,
        isDisabled && styles.buttonDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#FFFFFF" size="small" />
      ) : (
        <Text style={styles.dangerButtonText}>{label}</Text>
      )}
    </Pressable>
  );
}

export function GhostDangerButton(props: {
  label: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.ghostDangerButton,
        pressed && { backgroundColor: colors.errorBg },
        props.style,
      ]}
    >
      <Text style={styles.ghostDangerText}>{props.label}</Text>
    </Pressable>
  );
}

export function StatusBadge(props: {
  label: string;
  tone: StatusTone;
  symbolOverride?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const st = statusStyles[props.tone];
  const symbol = props.symbolOverride ?? st.symbol;
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`Status: ${props.label}`}
      style={[
        styles.badge,
        { backgroundColor: st.bg, borderColor: st.border },
        props.style,
      ]}
    >
      <Text style={[styles.badgeText, { color: st.text }]}>
        {symbol} {props.label}
      </Text>
    </View>
  );
}

export function Card(props: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, props.style]}>{props.children}</View>;
}

export function SectionHeader(props: { title: string; subtitle?: string; right?: React.ReactNode }) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionHeaderText}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          {props.title}
        </Text>
        {props.subtitle ? <Text style={styles.sectionSubtitle}>{props.subtitle}</Text> : null}
      </View>
      {props.right}
    </View>
  );
}

export function TextField(props: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  helperText?: string;
  errorText?: string;
  multiline?: boolean;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  accessibilityLabel?: string;
}) {
  return (
    <View style={styles.fieldContainer}>
      <Text style={styles.fieldLabel}>{props.label}</Text>
      <TextInput
        value={props.value}
        onChangeText={props.onChangeText}
        placeholder={props.placeholder}
        placeholderTextColor={colors.inkMuted}
        multiline={props.multiline}
        secureTextEntry={props.secureTextEntry}
        keyboardType={props.keyboardType}
        autoCapitalize={props.autoCapitalize ?? 'sentences'}
        accessibilityLabel={props.accessibilityLabel ?? props.label}
        style={[
          styles.input,
          props.multiline && styles.inputMultiline,
          Boolean(props.errorText) && styles.inputError,
        ]}
      />
      {props.errorText ? (
        <Text accessibilityRole="alert" style={styles.fieldError}>
          × {props.errorText}
        </Text>
      ) : props.helperText ? (
        <Text style={styles.fieldHelper}>{props.helperText}</Text>
      ) : null}
    </View>
  );
}

export function ChipSelector<T extends string>(props: {
  label: string;
  options: Array<{ value: T; label: string }>;
  selected: T;
  onSelect: (value: T) => void;
}) {
  return (
    <View style={styles.fieldContainer}>
      <Text style={styles.fieldLabel}>{props.label}</Text>
      <View style={styles.chipRow}>
        {props.options.map((opt) => {
          const active = opt.value === props.selected;
          return (
            <Pressable
              key={opt.value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${props.label}: ${opt.label}`}
              onPress={() => props.onSelect(opt.value)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {active ? `✓ ${opt.label}` : opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Banner(props: {
  tone: StatusTone;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const st = statusStyles[props.tone];
  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.banner,
        { backgroundColor: st.bg, borderColor: st.border },
        props.style,
      ]}
    >
      <Text style={[styles.bannerTitle, { color: st.text }]}>
        {st.symbol} {props.title}
      </Text>
      {props.message ? <Text style={[styles.bannerMessage, { color: st.text }]}>{props.message}</Text> : null}
      {props.actionLabel && props.onAction ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={props.actionLabel}
          onPress={props.onAction}
          style={[styles.bannerAction, { borderColor: st.border }]}
        >
          <Text style={[styles.bannerActionText, { color: st.text }]}>{props.actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function EmptyState(props: {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <Card style={styles.emptyCard}>
      <Text style={styles.emptySymbol}>○</Text>
      <Text style={styles.emptyTitle}>{props.title}</Text>
      <Text style={styles.emptyMessage}>{props.message}</Text>
      {props.actionLabel && props.onAction ? (
        <SecondaryButton label={props.actionLabel} onPress={props.onAction} style={{ marginTop: spacing.md }} />
      ) : null}
    </Card>
  );
}

export function LoadingState(props: { message?: string }) {
  return (
    <View style={styles.loadingWrap}>
      <ActivityIndicator size="large" color={colors.forestGreen} />
      <Text style={styles.loadingText}>{props.message ?? 'Loading...'}</Text>
    </View>
  );
}

export function ModalSheet(props: {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={props.visible} animationType="slide" transparent onRequestClose={props.onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text accessibilityRole="header" style={styles.modalTitle}>
                {props.title}
              </Text>
              {props.subtitle ? <Text style={styles.modalSubtitle}>{props.subtitle}</Text> : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close dialog"
              onPress={props.onClose}
              style={styles.modalCloseBtn}
            >
              <Text style={styles.modalCloseText}>Close</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
            {props.children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function KeyValueRow(props: { label: string; value: string; valueStyle?: StyleProp<TextStyle> }) {
  return (
    <View style={styles.kvRow}>
      <Text style={styles.kvLabel}>{props.label}</Text>
      <Text style={[styles.kvValue, props.valueStyle]}>{props.value}</Text>
    </View>
  );
}

export interface TabDefinition {
  id: string;
  label: string;
  badgeCount?: number;
}

export function BottomTabBar(props: {
  tabs: TabDefinition[];
  activeTab: string;
  onSelectTab: (id: string) => void;
}) {
  return (
    <View accessibilityRole="tablist" style={styles.tabBar}>
      {props.tabs.map((tab) => {
        const active = tab.id === props.activeTab;
        return (
          <Pressable
            key={tab.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={tab.label}
            onPress={() => props.onSelectTab(tab.id)}
            style={[styles.tabItem, active && styles.tabItemActive]}
          >
            <View style={styles.tabLabelWrap}>
              <Text numberOfLines={1} style={[styles.tabLabel, active && styles.tabLabelActive]}>
                {tab.label}
              </Text>
              {tab.badgeCount && tab.badgeCount > 0 ? (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>{tab.badgeCount > 99 ? '99+' : tab.badgeCount}</Text>
                </View>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  primaryButton: {
    minHeight: touchTarget.comfortable,
    backgroundColor: colors.forestGreen,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLarge: {
    minHeight: touchTarget.large,
  },
  primaryButtonPressed: {
    backgroundColor: colors.forestGreenDark,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.semibold,
  },
  buttonDisabled: {
    backgroundColor: colors.disabledBg,
  },
  buttonDisabledText: {
    color: colors.disabledText,
  },
  secondaryButton: {
    minHeight: touchTarget.min,
    backgroundColor: colors.surfaceWhite,
    borderWidth: 1.5,
    borderColor: colors.forestGreen,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonCompact: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  secondaryButtonPressed: {
    backgroundColor: colors.forestGreenMuted,
  },
  secondaryButtonDisabled: {
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceSubtle,
  },
  secondaryButtonText: {
    color: colors.forestGreenDark,
    fontSize: typography.fontSize.base,
    fontWeight: typography.fontWeight.semibold,
  },
  buttonTextCompact: {
    fontSize: typography.fontSize.sm,
  },
  dangerButton: {
    minHeight: touchTarget.comfortable,
    backgroundColor: colors.errorText,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerButtonPressed: {
    opacity: 0.88,
  },
  dangerButtonText: {
    color: '#FFFFFF',
    fontSize: typography.fontSize.base,
    fontWeight: typography.fontWeight.semibold,
  },
  ghostDangerButton: {
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.errorBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostDangerText: {
    color: colors.errorText,
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.semibold,
  },
  badge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: typography.fontSize.xs,
    fontWeight: typography.fontWeight.semibold,
  },
  card: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...elevation.card,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  sectionHeaderText: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: typography.fontSize.lg,
    fontWeight: typography.fontWeight.bold,
    color: colors.ink,
  },
  sectionSubtitle: {
    fontSize: typography.fontSize.sm,
    color: colors.inkSecondary,
    marginTop: 2,
  },
  fieldContainer: {
    marginBottom: spacing.md,
  },
  fieldLabel: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.semibold,
    color: colors.ink,
    marginBottom: spacing.xs,
  },
  input: {
    minHeight: touchTarget.comfortable,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceWhite,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: typography.fontSize.base,
    color: colors.ink,
  },
  inputMultiline: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  inputError: {
    borderColor: colors.errorText,
    backgroundColor: '#FFF9F9',
  },
  fieldHelper: {
    fontSize: typography.fontSize.xs,
    color: colors.inkMuted,
    marginTop: 4,
  },
  fieldError: {
    fontSize: typography.fontSize.xs,
    color: colors.errorText,
    fontWeight: typography.fontWeight.medium,
    marginTop: 4,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceWhite,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipActive: {
    backgroundColor: colors.forestGreen,
    borderColor: colors.forestGreen,
  },
  chipText: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.medium,
    color: colors.ink,
  },
  chipTextActive: {
    color: '#FFFFFF',
    fontWeight: typography.fontWeight.semibold,
  },
  banner: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  bannerTitle: {
    fontSize: typography.fontSize.base,
    fontWeight: typography.fontWeight.bold,
  },
  bannerMessage: {
    fontSize: typography.fontSize.sm,
    marginTop: 4,
    lineHeight: typography.lineHeight.sm,
  },
  bannerAction: {
    marginTop: spacing.sm,
    minHeight: touchTarget.min,
    borderWidth: 1,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
  bannerActionText: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.semibold,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
  },
  emptySymbol: {
    fontSize: 28,
    color: colors.inkMuted,
    marginBottom: spacing.sm,
  },
  emptyTitle: {
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.bold,
    color: colors.ink,
    textAlign: 'center',
  },
  emptyMessage: {
    fontSize: typography.fontSize.sm,
    color: colors.inkSecondary,
    textAlign: 'center',
    marginTop: spacing.xs,
    lineHeight: typography.lineHeight.base,
  },
  loadingWrap: {
    paddingVertical: spacing.xxxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: spacing.md,
    fontSize: typography.fontSize.base,
    color: colors.inkSecondary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  modalContainer: {
    maxHeight: '90%',
    backgroundColor: colors.mistWhite,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surfaceWhite,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    fontSize: typography.fontSize.lg,
    fontWeight: typography.fontWeight.bold,
    color: colors.ink,
  },
  modalSubtitle: {
    fontSize: typography.fontSize.xs,
    color: colors.inkSecondary,
    marginTop: 2,
  },
  modalCloseBtn: {
    minHeight: touchTarget.min,
    minWidth: touchTarget.min,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseText: {
    color: colors.forestGreenDark,
    fontSize: typography.fontSize.base,
    fontWeight: typography.fontWeight.semibold,
  },
  modalBody: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    gap: spacing.md,
  },
  kvLabel: {
    fontSize: typography.fontSize.sm,
    color: colors.inkMuted,
  },
  kvValue: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.semibold,
    color: colors.ink,
    flexShrink: 1,
    textAlign: 'right',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceWhite,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
  },
  tabItem: {
    flex: 1,
    minHeight: touchTarget.comfortable,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    marginHorizontal: 2,
    paddingHorizontal: 4,
  },
  tabItemActive: {
    backgroundColor: colors.forestGreenMuted,
  },
  tabLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  tabLabel: {
    fontSize: typography.fontSize.xs,
    fontWeight: typography.fontWeight.medium,
    color: colors.inkSecondary,
  },
  tabLabelActive: {
    color: colors.forestGreenDark,
    fontWeight: typography.fontWeight.bold,
  },
  tabBadge: {
    backgroundColor: colors.forestGreen,
    borderRadius: radii.pill,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  tabBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: typography.fontWeight.bold,
  },
});
