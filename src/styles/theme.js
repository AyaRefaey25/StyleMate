import { StyleSheet } from 'react-native';

export const colors = {
  // Primary & Brand
  primary: '#f09292', // Soft pink
  primaryLight: '#FFB6D9',
  primaryDark: '#f690ae',
  
  // Secondary & Accent
  secondary: '#F5E6D3', // Soft beige
  accent: '#FDB750', // Warm gold
  accentLight: '#FFE5B4',
  
  // Neutral
  white: '#FFFFFF',
  offWhite: '#FAFAF8',
  lightBeige: '#F9F7F4',
  lightGray: '#F0E9E3',
  gray: '#8B8680',
  darkGray: '#5A5551',
  text: '#2D2D2D',
  textSecondary: '#6B6B6B',
  textLight: '#999999',
  border: '#E8E3DB',
  
  // States
  success: '#aae4ac',
  error: '#FF6B6B',
  warning: '#FFB84D',
  
  // Gradients
  pinkGradient: ['#F94C89', '#FFB6D9'],
  beigeShadow: 'rgba(245, 230, 211, 0.3)',
};

export const commonStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.offWhite,
  },
  safeArea: {
    flex: 1,
    backgroundColor: colors.offWhite,
  },
  paddedContainer: {
    flex: 1,
    backgroundColor: colors.offWhite,
    paddingHorizontal: 16,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  button: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: colors.white,
    fontWeight: '600',
    fontSize: 16,
  },
  secondaryButton: {
    backgroundColor: colors.secondary,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: colors.text,
    fontWeight: '600',
    fontSize: 14,
  },
  text: {
    color: colors.text,
    fontSize: 16,
  },
  textSmall: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  textBold: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  textBoldLarge: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badge: {
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '600',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 12,
  },
});

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
};
