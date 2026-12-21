import React from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';

/**
 * Wraps a bottom sheet inside a Modal. When the keyboard opens, the sheet is lifted to sit
 * on top of it, and its content scrolls if it no longer fits, so the box being typed in
 * is never hidden. Put the dimmed overlay style on `overlayStyle` and the sheet's own
 * style (background, rounded corners, padding) on `sheetStyle`.
 */
export default function KeyboardSheet({ overlayStyle, sheetStyle, children }: any) {
  return (
    // "padding" on both platforms: with Android's edge-to-edge mode the window no longer
    // shrinks for the keyboard, so the sheet has to make room itself.
    <KeyboardAvoidingView behavior="padding" style={overlayStyle}>
      <View style={[sheetStyle, { maxHeight: '90%' }]}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} bounces={false}>
          {children}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}
