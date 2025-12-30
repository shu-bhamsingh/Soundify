import React, { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';

import { usePlayerStore } from './playerStore';

type Props = {
  children: React.ReactNode;
};

export const HydratePlayerProvider: React.FC<Props> = ({ children }) => {
  const isHydrated = usePlayerStore((s) => s.isHydrated);
  const hydrate = usePlayerStore((s) => s.hydrate);

  useEffect(() => {
    if (!isHydrated) {
      void hydrate();
    }
  }, [hydrate, isHydrated]);

  if (!isHydrated) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#020617',
        }}
      >
        <ActivityIndicator size="large" color="#22c55e" />
      </View>
    );
  }

  return <>{children}</>;
};


