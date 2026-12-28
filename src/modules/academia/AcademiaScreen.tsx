import { ChevronLeft, Dumbbell } from 'lucide-react-native';
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Card, Pill, Press, SectionLabel, styles } from '../../core/components';
import { theme } from '../../core/theme';
import { useNav } from '../../data/store';

/**
 * Academia module — registered placeholder. Phase 7 adds workout plans,
 * rest timer, nutrition and the interactive 3D body (Three.js stage moment,
 * never daily furniture). Nothing here fakes training data.
 */
export function AcademiaScreen() {
  const back = useNav((s) => s.back);
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 60, gap: 12 }} showsVerticalScrollIndicator={false}>
      <View style={styles.row}>
        <Press onPress={back} accessibilityLabel="Voltar">
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.8)', alignItems: 'center', justifyContent: 'center', ...theme.shadow }}>
            <ChevronLeft size={20} color={theme.graphite} />
          </View>
        </Press>
        <Text style={[styles.h1, styles.grow, { fontSize: 27 }]}>Academia</Text>
        <Pill label="Em breve" tone="amber" />
      </View>
      <Card>
        <View style={styles.row}>
          <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: theme.surfaceSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Dumbbell size={23} color={theme.graphiteSoft} />
          </View>
          <View style={styles.grow}>
            <Text style={styles.title}>Treino e alimentação dos dois</Text>
            <Text style={styles.sub}>Ficha, timer de descanso e refeições entram como módulo, sem mexer no resto do app.</Text>
          </View>
        </View>
      </Card>
      <Card>
        <SectionLabel>O que este módulo vai montar</SectionLabel>
        {['Treino do dia na aba Hoje', 'Corpo 3D com grupo muscular aceso', 'Histórico de carga por exercício', 'Refeições e lista de compras conectadas'].map((line) => (
          <View key={line} style={[styles.row, { paddingVertical: 8 }]}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.warmGray }} />
            <Text style={[styles.title, styles.grow]}>{line}</Text>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}
