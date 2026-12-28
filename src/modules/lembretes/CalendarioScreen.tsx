import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Avatar, AvatarPair, Card, CheckCircle, EmptyState, Press, SectionLabel, styles } from '../../core/components';
import { theme } from '../../core/theme';
import { dateKey, people } from '../../core/types';
import { useNav, useRitmo } from '../../data/store';

export function CalendarioScreen() {
  const reminders = useRitmo((s) => s.reminders);
  const toggle = useRitmo((s) => s.toggleReminder);
  const { back, openReminder } = useNav();
  const now = new Date();
  const [cursor, setCursor] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const [selected, setSelected] = useState(dateKey(now));
  const todayKey = dateKey(now);

  const cells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const startOffset = first.getDay();
    const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    const arr: (Date | null)[] = [];
    for (let i = 0; i < startOffset; i++) arr.push(null);
    for (let day = 1; day <= daysInMonth; day++) arr.push(new Date(cursor.getFullYear(), cursor.getMonth(), day));
    while (arr.length % 7 !== 0) arr.push(null);
    return arr;
  }, [cursor]);

  const dotsFor = (key: string) => {
    const dayItems = reminders.filter((r) => r.date === key);
    return {
      event: dayItems.some((r) => r.kind === 'event' && r.status === 'open'),
      overdue: key < todayKey && dayItems.some((r) => r.status === 'open'),
      done: dayItems.some((r) => r.status === 'done'),
    };
  };
  const selectedItems = reminders.filter((r) => r.date === selected)
    .sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'));
  const monthLabel = cursor.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 60, gap: 12 }} showsVerticalScrollIndicator={false}>
      <View style={styles.row}>
        <Press onPress={back} accessibilityLabel="Voltar">
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.8)', alignItems: 'center', justifyContent: 'center', ...theme.shadow }}>
            <ChevronLeft size={20} color={theme.graphite} />
          </View>
        </Press>
        <Text style={[styles.h1, styles.grow, { textTransform: 'capitalize', fontSize: 25 }]}>{monthLabel}</Text>
        <Press onPress={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} accessibilityLabel="Mês anterior">
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.8)', alignItems: 'center', justifyContent: 'center', ...theme.shadow }}>
            <ChevronLeft size={18} color={theme.graphiteSoft} />
          </View>
        </Press>
        <Press onPress={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} accessibilityLabel="Próximo mês">
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.8)', alignItems: 'center', justifyContent: 'center', ...theme.shadow }}>
            <ChevronRight size={18} color={theme.graphiteSoft} />
          </View>
        </Press>
      </View>

      <Card>
        <View style={{ flexDirection: 'row' }}>
          {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((dow, i) => (
            <Text key={i} style={{ flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '800', color: theme.muted, paddingVertical: 6 }}>{dow}</Text>
          ))}
        </View>
        {Array.from({ length: cells.length / 7 }, (_, week) => (
          <View key={week} style={{ flexDirection: 'row' }}>
            {cells.slice(week * 7, week * 7 + 7).map((day, i) => {
              if (!day) return <View key={i} style={{ flex: 1, height: 52 }} />;
              const key = dateKey(day);
              const isToday = key === todayKey;
              const isSelected = key === selected;
              const dots = dotsFor(key);
              return (
                <Press key={key} onPress={() => setSelected(key)} containerStyle={{ flex: 1 }}>
                  <View style={{ height: 52, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
                    <View style={{
                      width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
                      backgroundColor: isToday ? theme.graphite : isSelected ? theme.surfaceSoft : 'transparent',
                      borderWidth: isSelected && !isToday ? 1.5 : 0, borderColor: theme.graphite,
                    }}>
                      <Text style={{ fontSize: 15, fontWeight: isToday || isSelected ? '800' : '600', color: isToday ? '#fff' : theme.text }}>
                        {day.getDate()}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 3, height: 5 }}>
                      {dots.event ? <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: theme.graphite }} /> : null}
                      {dots.overdue ? <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: theme.red }} /> : null}
                      {dots.done ? <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: '#2FA84F' }} /> : null}
                    </View>
                  </View>
                </Press>
              );
            })}
          </View>
        ))}
        <View style={{ flexDirection: 'row', gap: 16, marginTop: 10, justifyContent: 'center' }}>
          {[['Compromisso', theme.graphite], ['Vencimento', theme.red], ['Feito', '#2FA84F']].map(([label, color]) => (
            <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
              <Text style={{ fontSize: 11.5, color: theme.muted, fontWeight: '600' }}>{label}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <SectionLabel>
          {new Date(`${selected}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
        </SectionLabel>
        {selectedItems.length ? selectedItems.map((r) => (
          <View key={r.id} style={[styles.row, { paddingVertical: 9 }]}>
            <CheckCircle done={r.status === 'done'} onPress={() => toggle(r.id)} />
            <Press onPress={() => openReminder(r.id)} containerStyle={styles.grow}>
              <View>
                <Text style={[styles.title, r.status === 'done' && styles.strike]}>{r.title}</Text>
                <Text style={styles.sub}>
                  {[r.time, r.status === 'done' && r.completedBy ? `feito por ${people[r.completedBy].name}` : null].filter(Boolean).join(' · ') || 'Sem hora'}
                </Text>
              </View>
            </Press>
            {r.assignee !== 'both' ? <Avatar person={r.assignee} size={28} /> : <AvatarPair size={28} />}
          </View>
        )) : <EmptyState title="Dia livre" subtitle="Nada marcado neste dia para vocês." />}
      </Card>
    </ScrollView>
  );
}
