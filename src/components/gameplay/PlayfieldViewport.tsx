import React, { useMemo, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import {
  PlayfieldTransform,
  computePlayfieldTransform,
} from '@/constants/playfield';
import { Colors, Radii } from '@/theme';

interface PlayfieldViewportProps {
  children: (transform: PlayfieldTransform) => React.ReactNode;
}

/**
 * Uniformly scales and centers the locked 400 x 700 logical playfield inside
 * the available safe area while extending the #E6F3F5 notebook background into margins.
 */
export function PlayfieldViewport({ children }: PlayfieldViewportProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((prev) =>
      prev.width === width && prev.height === height ? prev : { width, height }
    );
  };

  const transform = useMemo(
    () => computePlayfieldTransform(size.width, size.height),
    [size.height, size.width]
  );

  return (
    <View style={styles.container} onLayout={handleLayout}>
      {size.width > 0 && size.height > 0 ? (
        <>
          <View
            pointerEvents="none"
            style={[
              styles.logicalFrame,
              {
                left: transform.offsetX,
                top: transform.offsetY,
                width: transform.renderWidth,
                height: transform.renderHeight,
              },
            ]}
          />
          {children(transform)}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
  },
  logicalFrame: {
    position: 'absolute',
    borderRadius: Radii.md,
    borderWidth: 1.5,
    borderColor: Colors.paleIceBlue,
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
  },
});
