import { StyleSheet, View } from 'react-native';

import { useOffline } from '@/api/offline';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

/** Says plainly that what is on screen came from the cache, not the server. */
export function OfflineBanner() {
  const offline = useOffline();

  if (!offline) {
    return null;
  }

  return (
    <View style={styles.banner}>
      <ThemedText type="small" style={styles.text}>
        Sin conexión · mostrando lo último que se guardó
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: '#FFE9A8',
    borderRadius: 10,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  text: {
    color: '#5C4300',
  },
});
