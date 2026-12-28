import { ChevronLeft, Wallet } from 'lucide-react-native';
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Card, Pill, Press, SectionLabel, styles } from '../../core/components';
import { fmtBRL, theme } from '../../core/theme';
import { useNav, useRitmo } from '../../data/store';

/**
 * Financeiro module — registered in the module registry, screens land in
 * Phase 6 (hybrid shared/private accounts, card statements, installments).
 * This placeholder shows real market expenses already captured by receipts,
 * proving the module mounts on live data without faking a finance engine.
 */
export function FinanceiroScreen() {
  const expenses = useRitmo((s) => s.expenses);
  const back = useNav((s) => s.back);
  const total = expenses.reduce((acc, e) => acc + e.amountCents, 0);
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 60, gap: 12 }} showsVerticalScrollIndicator={false}>
      <View style={styles.row}>
        <Press onPress={back} accessibilityLabel="Voltar">
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.8)', alignItems: 'center', justifyContent: 'center', ...theme.shadow }}>
            <ChevronLeft size={20} color={theme.graphite} />
          </View>
        </Press>
        <Text style={[styles.h1, styles.grow, { fontSize: 27 }]}>Financeiro</Text>
        <Pill label="Em breve" tone="amber" />
      </View>
      <Card>
        <View style={styles.row}>
          <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: theme.surfaceSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Wallet size={23} color={theme.graphiteSoft} />
          </View>
          <View style={styles.grow}>
            <Text style={styles.title}>Conta conjunta + contas privadas</Text>
            <Text style={styles.sub}>Entradas, saídas, cartão com fatura e parcelas — próxima fase do Ritmo.</Text>
          </View>
        </View>
      </Card>
      <Card>
        <SectionLabel>Já registrado pelas notas de mercado</SectionLabel>
        <Text style={{ fontSize: 26, fontWeight: '800', letterSpacing: -0.6, color: theme.text }}>{fmtBRL(total)}</Text>
        {expenses.map((e) => (
          <View key={e.id} style={[styles.row, { paddingVertical: 8 }]}>
            <Text style={[styles.title, styles.grow]}>{e.description}</Text>
            <Text style={styles.sub}>{e.dateLabel} · </Text>
            <Text style={{ fontWeight: '800', color: theme.text }}>{fmtBRL(e.amountCents)}</Text>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}
