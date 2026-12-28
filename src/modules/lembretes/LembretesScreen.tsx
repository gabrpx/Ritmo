import { Bell, CalendarDays, Clock, History, MapPin, Repeat, Sparkles, User } from 'lucide-react-native';
import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import {
  Avatar, AvatarPair, Card, CheckCircle, EmptyState, Pill, Press, PrimaryButton, SectionLabel, Sheet, styles,
} from '../../core/components';
import { ITEM_ENTERING, ITEM_EXITING, LIST_LAYOUT } from '../../core/motion';
import { SwipeableRow } from '../../core/SwipeableRow';
import { theme } from '../../core/theme';
import { Reminder, addDays, dateKey, people } from '../../core/types';
import { useNav, useRitmo } from '../../data/store';

export interface ParsedReminder { title: string; date: string | null; time?: string; chips: string[] }

/** Natural-language quick add: "pagar internet dia 29 às 9h", "buscar ana amanhã 19h". */
export function parseNatural(input: string): ParsedReminder {
  const now = new Date();
  let text = ` ${input.trim()} `;
  const chips: string[] = [];
  let date: string | null = dateKey(now);
  let time: string | undefined;

  const dayMatch = text.match(/\bdia\s+(\d{1,2})\b/i);
  if (dayMatch) {
    const day = Math.min(31, Math.max(1, parseInt(dayMatch[1], 10)));
    const candidate = new Date(now.getFullYear(), now.getMonth(), day);
    if (candidate < new Date(now.getFullYear(), now.getMonth(), now.getDate())) candidate.setMonth(candidate.getMonth() + 1);
    date = dateKey(candidate);
    chips.push(`Dia ${day}`);
    text = text.replace(dayMatch[0], ' ');
  } else if (/\bamanh[ãa]\b/i.test(text)) {
    date = dateKey(addDays(now, 1));
    chips.push('Amanhã');
    text = text.replace(/\bamanh[ãa]\b/i, ' ');
  } else if (/\bhoje\b/i.test(text)) {
    chips.push('Hoje');
    text = text.replace(/\bhoje\b/i, ' ');
  }
  const timeMatch = text.match(/(?:[àa]s\s*)?(\d{1,2})(?::(\d{2}))?\s*h(?:(\d{2}))?\b/i);
  if (timeMatch) {
    const hh = Math.min(23, parseInt(timeMatch[1], 10));
    const mm = timeMatch[2] ?? timeMatch[3] ?? '00';
    time = `${String(hh).padStart(2, '0')}:${mm}`;
    chips.push(time);
    text = text.replace(timeMatch[0], ' ');
  }
  const title = text.replace(/\s+/g, ' ').trim().replace(/^./, (c) => c.toUpperCase());
  return { title: title || input.trim(), date, time, chips };
}

function ReminderRow({ reminder, showDivider = false }: { reminder: Reminder; showDivider?: boolean }) {
  const toggle = useRitmo((s) => s.toggleReminder);
  const removeReminder = useRitmo((s) => s.removeReminder);
  const openReminder = useNav((s) => s.openReminder);
  const showToast = useNav((s) => s.showToast);
  const done = reminder.status === 'done';

  const handleToggle = () => toggle(reminder.id);
  const handleRemove = () => {
    removeReminder(reminder.id);
    showToast('Lembrete removido.');
  };

  return (
    <Animated.View
      layout={LIST_LAYOUT}
      entering={ITEM_ENTERING}
      exiting={ITEM_EXITING}
      style={showDivider ? styles.hairline : undefined}
    >
      <SwipeableRow
        onSwipeRight={handleToggle}
        onSwipeLeft={handleRemove}
        rightDone={done}
        rightLabel={done ? 'Reabrir' : 'Concluir'}
        leftLabel="Remover"
      >
        <View style={[styles.row, { paddingVertical: 10 }]}>
          <CheckCircle done={done} onPress={handleToggle} />
          <Press onPress={() => openReminder(reminder.id)} containerStyle={styles.grow}>
            <View>
              <Text style={[styles.title, done && styles.strike]}>{reminder.title}</Text>
              <Text style={styles.sub}>
                {done && reminder.completedBy
                  ? `${people[reminder.completedBy].name} concluiu · ${reminder.completedLabel ?? ''}`
                  : [reminder.time, reminder.repeat, reminder.note].filter(Boolean).join(' · ') || 'Sem hora'}
              </Text>
            </View>
          </Press>
          {reminder.repeat ? <Repeat size={15} color={theme.faint} /> : null}
          {reminder.assignee !== 'both' ? <Avatar person={reminder.assignee} size={28} /> : <AvatarPair size={28} />}
        </View>
      </SwipeableRow>
    </Animated.View>
  );
}

const segments = ['Hoje', 'Próximos', 'Listas', 'Concluídos'] as const;

export function LembretesScreen() {
  const reminders = useRitmo((s) => s.reminders);
  const addReminder = useRitmo((s) => s.addReminder);
  const { go, showToast } = useNav();
  const [segment, setSegment] = useState<(typeof segments)[number]>('Hoje');
  const [query, setQuery] = useState('');
  const [quick, setQuick] = useState('');
  const quickInputRef = useRef<TextInput>(null);
  const todayKey = dateKey(new Date());
  const parsed = useMemo(() => (quick.trim().length > 2 ? parseNatural(quick) : null), [quick]);

  const visible = reminders.filter((r) => {
    if (query && !r.title.toLowerCase().includes(query.toLowerCase())) return false;
    if (segment === 'Concluídos') return r.status === 'done';
    if (segment === 'Hoje') return r.date === todayKey || (r.date !== null && r.date < todayKey && r.status === 'open') || (r.date === null && r.status === 'open');
    if (segment === 'Próximos') return r.status === 'open' && r.date !== null && r.date > todayKey;
    return true;
  });
  const overdue = visible.filter((r) => r.status === 'open' && r.date && r.date < todayKey);
  const todayList = visible
    .filter((r) => r.date === todayKey)
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'open' ? -1 : 1;
      return (a.time ?? '99').localeCompare(b.time ?? '99');
    });
  const noTime = visible.filter((r) => r.date === null && r.status === 'open');
  const upcoming = visible.filter((r) => r.date && r.date > todayKey).sort((a, b) => (a.date! + (a.time ?? '')).localeCompare(b.date! + (b.time ?? '')));
  const doneList = visible.filter((r) => r.status === 'done');
  const week = Array.from({ length: 7 }, (_, i) => addDays(new Date(), i - 3));

  const submitQuick = () => {
    if (!parsed || !parsed.title) return;
    addReminder({ title: parsed.title, date: parsed.date, time: parsed.time, kind: parsed.time ? 'event' : 'task' });
    setQuick('');
    showToast('Lembrete criado.');
  };

  const focusQuickAdd = () => quickInputRef.current?.focus();

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 130, gap: 12 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <View style={styles.row}>
        <Text style={[styles.h1, styles.grow]}>Lembretes</Text>
        <Press onPress={() => go({ name: 'calendario' })} accessibilityLabel="Abrir calendário do mês">
          <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.75)', alignItems: 'center', justifyContent: 'center', ...theme.shadow }}>
            <CalendarDays size={19} color={theme.graphite} strokeWidth={2} />
          </View>
        </Press>
      </View>

      <TextInput
        value={query} onChangeText={setQuery} placeholder="Buscar lembrete"
        placeholderTextColor={theme.faint} style={styles.input} returnKeyType="search"
      />

      <View style={{ flexDirection: 'row', backgroundColor: 'rgba(236,233,226,0.85)', borderRadius: 999, padding: 4 }}>
        {segments.map((seg) => (
          <Press key={seg} onPress={() => setSegment(seg)} containerStyle={{ flex: 1 }}>
            <View style={{
              borderRadius: 999, paddingVertical: 9, alignItems: 'center',
              backgroundColor: segment === seg ? theme.graphite : 'transparent',
            }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: segment === seg ? '#fff' : theme.graphiteSoft }}>{seg}</Text>
            </View>
          </Press>
        ))}
      </View>

      <Press onPress={() => go({ name: 'calendario' })}>
        <Card style={{ paddingVertical: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {week.map((day) => {
              const key = dateKey(day);
              const isToday = key === todayKey;
              const has = reminders.some((r) => r.date === key && r.status === 'open');
              return (
                <View key={key} style={{ alignItems: 'center', gap: 4, width: 38 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: theme.muted }}>
                    {day.toLocaleDateString('pt-BR', { weekday: 'narrow' }).toUpperCase()}
                  </Text>
                  <View style={{
                    width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center',
                    backgroundColor: isToday ? theme.graphite : 'transparent',
                  }}>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: isToday ? '#fff' : theme.text }}>{day.getDate()}</Text>
                  </View>
                  <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: has ? theme.graphite : 'transparent' }} />
                </View>
              );
            })}
          </View>
          <Text style={{ fontSize: 11.5, color: theme.muted, textAlign: 'center', marginTop: 6, fontWeight: '600' }}>
            Toque para abrir o mês inteiro
          </Text>
        </Card>
      </Press>

      <Card>
        <View style={[styles.row, { gap: 8 }]}>
          <Sparkles size={17} color={theme.graphite} />
          <TextInput
            ref={quickInputRef}
            value={quick} onChangeText={setQuick}
            placeholder="Ex.: pagar internet dia 29 às 9h"
            placeholderTextColor={theme.faint}
            style={{ flex: 1, fontSize: 15.5, color: theme.text, paddingVertical: 4 }}
            returnKeyType="done" onSubmitEditing={submitQuick}
          />
        </View>
        {parsed ? (
          <Animated.View entering={FadeIn.duration(250)} style={{ marginTop: 10 }}>
            <Text style={styles.sub}>Entendi: <Text style={{ fontWeight: '700', color: theme.text }}>{parsed.title}</Text></Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              {parsed.chips.map((chip) => <Pill key={chip} label={chip} />)}
              {parsed.chips.length === 0 ? <Pill label="Hoje · sem hora" /> : null}
            </View>
            <PrimaryButton label="Criar lembrete" onPress={submitQuick} />
          </Animated.View>
        ) : null}
      </Card>

      {segment === 'Hoje' && (
        <>
          {overdue.length > 0 && (
            <Card>
              <SectionLabel color={theme.red}>Atrasado</SectionLabel>
              {overdue.map((r, idx) => <ReminderRow key={r.id} reminder={r} showDivider={idx > 0} />)}
            </Card>
          )}
          <Card>
            <SectionLabel>Hoje</SectionLabel>
            {todayList.length ? todayList.map((r, idx) => <ReminderRow key={r.id} reminder={r} showDivider={idx > 0} />)
              : (
                <EmptyState
                  title="Nada por aqui. Aproveita."
                  subtitle="Nenhum lembrete para hoje. Crie o primeiro em linguagem natural."
                  actionLabel="Criar primeiro lembrete"
                  onAction={focusQuickAdd}
                />
              )}
          </Card>
          {noTime.length > 0 && (
            <Card>
              <SectionLabel>Sem hora</SectionLabel>
              {noTime.map((r, idx) => <ReminderRow key={r.id} reminder={r} showDivider={idx > 0} />)}
            </Card>
          )}
        </>
      )}
      {segment === 'Próximos' && (
        <Card>
          <SectionLabel>Próximos dias</SectionLabel>
          {upcoming.length ? upcoming.map((r, idx) => (
            <View key={r.id} style={idx > 0 ? styles.hairline : undefined}>
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.muted, marginTop: 8 }}>
                {new Date(`${r.date}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase()}
              </Text>
              <ReminderRow reminder={r} />
            </View>
          )) : (
            <EmptyState
              title="Semana livre"
              subtitle="Nada agendado nos próximos dias."
              actionLabel="Agendar lembrete"
              onAction={focusQuickAdd}
            />
          )}
        </Card>
      )}
      {segment === 'Listas' && (
        <Card>
          <SectionLabel>Listas</SectionLabel>
          {['Casa', 'Trabalho', 'Mercado'].map((name, idx) => {
            const count = reminders.filter((r) => r.status === 'open').length;
            return (
              <Press key={name} onPress={() => setSegment('Hoje')}>
                <View style={[styles.row, { paddingVertical: 11 }, idx > 0 && styles.hairline]}>
                  <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: theme.surfaceSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Bell size={18} color={theme.graphiteSoft} />
                  </View>
                  <Text style={[styles.title, styles.grow]}>{name}</Text>
                  <Pill label={`${name === 'Casa' ? count : name === 'Mercado' ? 1 : 0} abertos`} />
                </View>
              </Press>
            );
          })}
        </Card>
      )}
      {segment === 'Concluídos' && (
        <Card>
          <SectionLabel>Concluídos</SectionLabel>
          {doneList.length ? doneList.map((r, idx) => <ReminderRow key={r.id} reminder={r} showDivider={idx > 0} />)
            : (
              <EmptyState
                title="Nada concluído ainda"
                subtitle="Quando vocês fecharem algo, aparece aqui com quem fez."
                actionLabel="Criar lembrete"
                onAction={() => { setSegment('Hoje'); setTimeout(focusQuickAdd, 60); }}
              />
            )}
        </Card>
      )}
    </ScrollView>
  );
}

function DetailRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <View style={[styles.row, { paddingVertical: 9 }]}>
      <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: theme.surfaceSoft, alignItems: 'center', justifyContent: 'center' }}>{icon}</View>
      <View style={styles.grow}>
        <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 0.8, color: theme.muted, textTransform: 'uppercase' }}>{label}</Text>
        <Text style={[styles.title, { fontSize: 15 }]}>{value}</Text>
      </View>
    </View>
  );
}

export function ReminderDetailSheet() {
  const id = useNav((s) => s.reminderDetailId);
  const openReminder = useNav((s) => s.openReminder);
  const showToast = useNav((s) => s.showToast);
  const reminder = useRitmo((s) => s.reminders.find((r) => r.id === id));
  const { toggleReminder, toggleSubtask, updateReminder, removeReminder } = useRitmo();
  if (!reminder) return <Sheet visible={false} onClose={() => openReminder(null)}><View /></Sheet>;
  const assigneeLabel = reminder.assignee === 'both' ? 'Vocês dois' : people[reminder.assignee].name;
  const dateLabel = reminder.date
    ? new Date(`${reminder.date}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
    : 'Sem data';

  return (
    <Sheet visible onClose={() => openReminder(null)}>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        <Text style={{ fontSize: 22, fontWeight: '800', letterSpacing: -0.5, color: theme.text }}>{reminder.title}</Text>
        {reminder.note ? <Text style={[styles.sub, { fontSize: 14, marginTop: 6 }]}>{reminder.note}</Text> : null}
        <View style={{ marginTop: 12 }}>
          <DetailRow icon={<Clock size={17} color={theme.graphiteSoft} />} label="Quando" value={`${dateLabel}${reminder.time ? ` · ${reminder.time}` : ''}`} />
          <DetailRow icon={<Bell size={17} color={theme.graphiteSoft} />} label="Aviso" value={reminder.remindBefore ?? 'Na hora'} />
          <DetailRow icon={<User size={17} color={theme.graphiteSoft} />} label="Responsável" value={assigneeLabel} />
          {reminder.repeat ? <DetailRow icon={<Repeat size={17} color={theme.graphiteSoft} />} label="Repete" value={reminder.repeat} /> : null}
          {reminder.place ? <DetailRow icon={<MapPin size={17} color={theme.graphiteSoft} />} label="Local" value={reminder.place} /> : null}
          <DetailRow icon={<History size={17} color={theme.graphiteSoft} />} label="Histórico" value={`Criado por ${people[reminder.createdBy].name} · ${reminder.createdLabel}`} />
        </View>

        {reminder.subtasks.length > 0 && (
          <View style={{ marginTop: 14 }}>
            <SectionLabel>Subtarefas</SectionLabel>
            {reminder.subtasks.map((st) => (
              <View key={st.id} style={[styles.row, { paddingVertical: 8 }]}>
                <CheckCircle done={st.done} size={24} onPress={() => toggleSubtask(reminder.id, st.id)} />
                <Text style={[styles.title, styles.grow, st.done && styles.strike]}>{st.title}</Text>
              </View>
            ))}
          </View>
        )}

        <PrimaryButton
          label={reminder.status === 'done' ? 'Reabrir' : 'Concluir'}
          onPress={() => { toggleReminder(reminder.id); openReminder(null); showToast(reminder.status === 'done' ? 'Lembrete reaberto.' : 'Feito.'); }}
        />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <PrimaryButton secondary label="Adiar 1 dia" onPress={() => {
              if (reminder.date) updateReminder(reminder.id, { date: dateKey(addDays(new Date(`${reminder.date}T12:00:00`), 1)) });
              openReminder(null); showToast('Adiado para amanhã.');
            }} />
          </View>
          <View style={{ flex: 1 }}>
            <PrimaryButton secondary label={reminder.assignee === 'ana' ? 'Atribuir a mim' : 'Atribuir a Ana'} onPress={() => {
              updateReminder(reminder.id, { assignee: reminder.assignee === 'ana' ? 'gabriel' : 'ana' });
              openReminder(null); showToast('Responsável atualizado. Push enviado.');
            }} />
          </View>
        </View>
        <PrimaryButton
          secondary
          label="Remover lembrete"
          onPress={() => { removeReminder(reminder.id); openReminder(null); showToast('Lembrete removido.'); }}
        />
      </ScrollView>
    </Sheet>
  );
}
