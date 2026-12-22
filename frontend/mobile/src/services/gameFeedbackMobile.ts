import AsyncStorage from '@react-native-async-storage/async-storage';
import { Audio } from 'expo-av';
import { Vibration } from 'react-native';

const SOUND_KEY = 'pa_mobile_game_sound';
const VIBRATION_KEY = 'pa_mobile_game_vibration';
const MASTER_VOLUME_KEY = 'pa_mobile_game_volume';

const SOUND_SOURCES = {
  correct: require('../../assets/audio/correct.wav'),
  wrong: require('../../assets/audio/wrong.wav'),
  victory: require('../../assets/audio/victory.wav'),
};

export interface MobileGameFeedbackPreferences {
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  masterVolume: number;
}

let activeSound: Audio.Sound | null = null;

export async function loadMobileGameFeedbackPreferences(): Promise<MobileGameFeedbackPreferences> {
  const [soundPreference, vibrationPreference, volumePreference] = await Promise.all([
    AsyncStorage.getItem(SOUND_KEY),
    AsyncStorage.getItem(VIBRATION_KEY),
    AsyncStorage.getItem(MASTER_VOLUME_KEY),
  ]);
  const storedVolume = Number(volumePreference);
  return {
    soundEnabled: soundPreference !== 'off',
    vibrationEnabled: vibrationPreference !== 'off',
    masterVolume:
      Number.isFinite(storedVolume) && storedVolume >= 0 && storedVolume <= 100
        ? storedVolume
        : 70,
  };
}

export async function saveMobileGameFeedbackPreferences(
  preferences: MobileGameFeedbackPreferences
): Promise<void> {
  await Promise.all([
    AsyncStorage.setItem(SOUND_KEY, preferences.soundEnabled ? 'on' : 'off'),
    AsyncStorage.setItem(VIBRATION_KEY, preferences.vibrationEnabled ? 'on' : 'off'),
    AsyncStorage.setItem(MASTER_VOLUME_KEY, String(preferences.masterVolume)),
  ]);
}

export async function playMobileGameSound(
  kind: keyof typeof SOUND_SOURCES
): Promise<void> {
  const preferences = await loadMobileGameFeedbackPreferences();
  if (!preferences.soundEnabled) return;

  if (activeSound) {
    const previousSound = activeSound;
    activeSound = null;
    try {
      await previousSound.stopAsync();
    } catch {
      // The sound may already have finished.
    }
    await previousSound.unloadAsync();
  }

  await Audio.setAudioModeAsync({
    playsInSilentModeIOS: false,
    shouldDuckAndroid: true,
  });
  const { sound } = await Audio.Sound.createAsync(SOUND_SOURCES[kind], {
    shouldPlay: true,
    volume: preferences.masterVolume / 100,
  });
  activeSound = sound;
  sound.setOnPlaybackStatusUpdate((status) => {
    if (status.isLoaded && status.didJustFinish) {
      if (activeSound === sound) activeSound = null;
      void sound.unloadAsync().catch(() => undefined);
    }
  });
}

export async function stopMobileGameSound(): Promise<void> {
  if (!activeSound) return;
  const sound = activeSound;
  activeSound = null;
  await sound.stopAsync();
  await sound.unloadAsync();
}

export function vibrateForMobileGameFeedback(
  kind: 'correct' | 'wrong',
  enabled: boolean
): void {
  if (!enabled) return;
  try {
    Vibration.vibrate(kind === 'correct' ? [0, 80, 50, 80] : [180]);
  } catch {
    return;
  }
}
