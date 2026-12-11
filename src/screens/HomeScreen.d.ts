import React from 'react';

export interface HomeScreenProps {
  stars?: number;
  maxStars?: number;
  level?: number;
  solved?: number;
  totalLevels?: number;
  onPlay?: () => void;
  onLevels?: () => void;
  onHowToPlay?: () => void;
  onSettings?: () => void;
  topInset?: number;
}

declare const HomeScreen: React.ComponentType<HomeScreenProps>;

export default HomeScreen;
