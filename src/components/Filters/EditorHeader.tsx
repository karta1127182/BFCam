import React from 'react';
import {StyleSheet, useWindowDimensions} from 'react-native';
import {ChevronLeft} from 'lucide-react-native';
import {Pressable, Text, View} from '../../i18n/components';
import {colors} from '../../theme';

type Props = {
  trialPanel?: React.ReactNode;
  backLabel: string;
  saveLabel: string;
  saving: boolean;
  sharing: boolean;
  disabled: boolean;
  onBack: () => void;
  onSave: () => void;
  onShare: () => void;
};

export function EditorHeader({trialPanel, backLabel, saveLabel, saving, sharing, disabled, onBack, onSave, onShare}: Props) {
  const {width, fontScale} = useWindowDimensions();
  const busy = saving || sharing;
  const unavailable = busy || disabled;
  const shareText = sharing ? '準備中…' : '分享';
  const saveText = saving ? '儲存中…' : saveLabel;
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={backLabel} onPress={onBack}
        disabled={busy} accessibilityState={{disabled: busy}}
        style={({pressed}) => [styles.action, styles.back, pressed && styles.pressed, busy && styles.disabled]}>
        <ChevronLeft size={23} color={colors.text} />
      </Pressable>
      <View style={styles.heading}>
        {width / fontScale >= 340 &&
          <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={styles.title}>編輯照片</Text>}
      </View>
      {trialPanel}
      <Pressable accessibilityRole="button" accessibilityLabel={shareText} onPress={onShare}
        disabled={unavailable} accessibilityState={{disabled: unavailable, busy: sharing}}
        style={({pressed}) => [styles.action, pressed && styles.pressed, unavailable && styles.disabled]}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.share}>{shareText}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={saveText} onPress={onSave}
        disabled={unavailable} accessibilityState={{disabled: unavailable, busy: saving}}
        style={({pressed}) => [styles.action, styles.save, pressed && styles.pressed, unavailable && styles.disabled]}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.saveLabel}>{saveText}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {minHeight: 56, paddingHorizontal: 10, paddingVertical: 6, gap: 6, flexDirection: 'row', alignItems: 'center'},
  heading: {flex: 1},
  title: {color: colors.text, fontSize: 17, fontWeight: '700'},
  action: {minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, maxWidth: '30%'},
  back: {width: 44, paddingHorizontal: 0},
  share: {color: colors.text, fontSize: 14, fontWeight: '600'},
  save: {paddingHorizontal: 12, borderRadius: 16, backgroundColor: colors.primary},
  saveLabel: {fontSize: 14, color: colors.background, fontWeight: '800'},
  pressed: {opacity: 0.7},
  disabled: {opacity: 0.45},
});
