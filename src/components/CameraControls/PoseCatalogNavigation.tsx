import React from 'react';
import {ScrollView, StyleSheet} from 'react-native';
import {ArrowLeft} from 'lucide-react-native';
import {Pressable, Text, View} from '../../i18n/components';
import {colors} from '../../theme';
import {CameraPanelTransition} from './CameraPanelTransition';

export type PoseCatalogStep = 'category' | 'group' | 'accessory' | 'scene' | 'results';

type Option = {
  label: string;
  accessibilityLabel?: string;
  selected?: boolean;
  onPress: () => void;
};

type Props = {
  step: PoseCatalogStep;
  summary: string;
  options: Option[];
  onBack: () => void;
};

export function PoseCatalogNavigation({step, summary, options, onBack}: Props) {
  return (
    <View style={styles.row}>
      {step !== 'category' && <Pressable accessibilityRole="button" accessibilityLabel="返回上一層"
        onPress={onBack} style={styles.back}>
        <ArrowLeft size={20} color={colors.primarySoft} />
      </Pressable>}
      <CameraPanelTransition key={step} style={styles.content}>
        {step === 'results' ? <Text style={styles.summary} numberOfLines={1}>{summary}</Text> :
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.options}>
            {options.map(option => (
              <Pressable key={option.label} accessibilityRole="tab"
                accessibilityLabel={option.accessibilityLabel ?? option.label}
                accessibilityState={{selected: !!option.selected}} onPress={option.onPress}
                style={[styles.option, option.selected && styles.selected]}>
                <Text style={[styles.label, option.selected && styles.activeLabel]}>{option.label}</Text>
              </Pressable>
            ))}
          </ScrollView>}
      </CameraPanelTransition>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 14},
  back: {width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
    borderRadius: 14, borderWidth: 1, borderColor: '#353D44', backgroundColor: '#22282E'},
  content: {flex: 1, minWidth: 0},
  options: {gap: 6, paddingRight: 14},
  option: {minHeight: 44, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 14,
    backgroundColor: '#22282E', borderWidth: 1, borderColor: '#353D44'},
  selected: {backgroundColor: '#3A3023', borderColor: '#B39260'},
  label: {fontSize: 13, color: colors.textSecondary, fontWeight: '600'},
  activeLabel: {color: colors.primarySoft},
  summary: {fontSize: 14, color: colors.primarySoft, fontWeight: '700', paddingRight: 14},
});
