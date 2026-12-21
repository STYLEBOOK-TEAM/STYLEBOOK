import React from 'react';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

/**
 * A ScrollView for screens with text boxes. When the keyboard opens, it scrolls so the
 * box being typed in sits just above the keyboard instead of underneath it.
 * Use it in place of ScrollView on any screen that has a TextInput.
 */
export default function FormScroll({ children, contentContainerStyle, ...rest }: any) {
  return (
    <KeyboardAwareScrollView
      bottomOffset={32}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={contentContainerStyle}
      {...rest}
    >
      {children}
    </KeyboardAwareScrollView>
  );
}
