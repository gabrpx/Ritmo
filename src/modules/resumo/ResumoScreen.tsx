import { ChevronLeft } from 'lucide-react-native';
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Avatar, Card, DayRing, Pill, Press, ProgressBar, SectionLabel, styles } from '../../core/components';
import { fmtBRL, theme } from '../../core/theme';
import { useNav, useRitmo } from '../../data/store';

export function ResumoScreen() {
  const { reminders, expenses, items } = useRitmo();
  const { back, setTab } = useNav();
  const done = reminders.filter((r) => r.status === 'done');
  const open = reminders.filter((r) => r.status === 'open');
  const doneGabriel = done.filter((r) => r.completedBy === 'gabriel').length;
  const doneAna = done.filter((r) => r.completedBy === 'ana').length;
  const marketSpend = expenses.reduce((acc, e) => acc + e.amountCents, 0);
  const bought = items.filter((i) => i.status === 'bought').length;
  const total = reminders.length;
  const progress = total ? done.length / total : 0;

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 60, gap: 12 }} showsVerticalScrollIndicator={false}>
      <View style={styles.row}>
        <Press onPress={back} accessibilityLabel="Voltar">
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.8)', alignItems: 'center', justifyContent: 'center', ...theme.shadow }}>
            <ChevronLeft size={20} color={theme.graphite} />
          </View>
        </Press>
        <Text style={[styles.h1, styles.grow, { fontSize: 27 }]}>Resumo da semana</Text>
      </View>

      <Card>
        <View style={styles.row}>
          <DayRing progress={progress} size={92} />
          <View style={styles.grow}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: theme.text, letterSpacing: -0.3 }}>Semana no ritmo</Text>
            <Text style={styles.sub}>{done.length} de {total} coisas fechadas por vocês dois.</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
              <Pill label={`Gabriel · ${doneGabriel}`} />
              <Pill label={`Ana · ${doneAna}`} />
            </View>
          </View>
        </View>
      </Card>

      <Card>
        <SectionLabel>Quem fez o quê</SectionLabel>
        {(['gabriel', 'ana'] as const).map((person) => {
          const count = person === 'gabriel' ? doneGabriel : doneAna;
          return (
            <View key={person} style={{ marginBottom: 12 }}>
              <View style={[styles.row, { marginBottom: 7 }]}>
                <Avatar person={person} size={30} />
                <Text style={[styles.title, styles.grow]}>{person === 'gabriel' ? 'Gabriel' : 'Ana'}</Text>
                <Text style={{ fontWeight: '800', color: theme.text }}>{count} feitas</Text>
              </View>
              <ProgressBar value={done.length ? count / done.length : 0} />
            </View>
          );
        })}
      </Card>

      <Press onPress={() => setTab('compras')}>
        <Card>
          <SectionLabel>Mercado</SectionLabel>
          <Text style={{ fontSize: 26, fontWeight: '800', letterSpacing: -0.6, color: theme.text }}>{fmtBRL(marketSpend)}</Text>
          <Text style={styles.sub}>
            em {expenses.length} {expenses.length === 1 ? 'compra registrada' : 'compras registradas'} · {bought} itens confirmados por nota
          </Text>
        </Card>
      </Press>

      <Card>
        <SectionLabel>Ficou para a próxima</SectionLabel>
        {open.slice(0, 4).map((r) => (
          <View key={r.id} style={[styles.row, { paddingVertical: 8 }]}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.warmGray }} />
            <Text style={[styles.title, styles.grow]}>{r.title}</Text>
            {r.assignee !== 'both' ? <Avatar person={r.assignee} size={26} /> : null}
          </View>
        ))}
        {open.length === 0 ? <Text style={styles.sub}>Nada pendente. Semana limpa.</Text> : null}
      </Card>
    </ScrollView>
  );
}
