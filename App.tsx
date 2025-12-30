import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { RootNavigator } from './navigation';
import { MiniPlayer } from './components/MiniPlayer';
import { HydratePlayerProvider } from './store/HydratePlayerProvider';

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <HydratePlayerProvider>
          <NavigationContainer>
            <RootNavigator />
            <MiniPlayer />
            <StatusBar style="light" />
          </NavigationContainer>
        </HydratePlayerProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}


