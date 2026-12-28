import { ChevronRight, Clock, Search, ShoppingBasket } from 'lucide-react-native';
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import {
  Avatar, AvatarPair, Card, CheckCircle, DayRing, EmptyState, Pill, Press, ProgressBar,
  SyncIndicator, styles,
} from '../../core/components';
import { theme } from '../../core/theme';
import { dateKey, people } from '../../core/types';
import { useNav, useRitmo } from '../../data/store';

export function HojeScreen() {
  const { reminders, items, online, pendingSync, toggleReminder, syncStatus, householdId } = useRitmo();
  const { setTab, go, openReminder, setQuickAdd } = useNav();
  const todayKey = dateKey(new Date());
  const todayItems = reminders.filter((r) => r.date === todayKey);
  const done = todayItems.filter((r) => r.status === 'done').length;
  const progress = todayItems.length ? done / todayItems.length : 0;

  const openTodaySorted = todayItems
    .filter((r) => r.status === 'open')
    .sort((a, b) => {
      // Prioritize timed events/tasks first, then untimed
      const aTime = a.time ?? '99:99';
      const bTime = b.time ?? '99:99';
      if (aTime !== bTime) return aTime.localeCompare(bTime);
      return (a.kind === 'event' ? 0 : 1) - (b.kind === 'event' ? 0 : 1);
    });

  const priorityItem = openTodaySorted[0] ?? null;

  const dueTomorrow = reminders
    .filter((r) => r.status === 'open' && r.date && r.date > todayKey)
    .sort((a, b) => (a.date! + (a.time ?? '')).localeCompare(b.date! + (b.time ?? '')))[0];

  const remainingTasks = todayItems
    .filter((r) => r.id !== priorityItem?.id)
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'open' ? -1 : 1;
      return (a.time ?? '99:99').localeCompare(b.time ?? '99:99');
    })
    .slice(0, 4);

  const mercado = items.filter((i) => i.listId === 'mercado' && i.status !== 'bought');
  const inCart = mercado.filter((i) => i.status === 'in_cart').length;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const dateLabel = new Date().toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'long' }).replace('.', '');

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 130, gap: 12 }} showsVerticalScrollIndicator={false}>
      <SyncIndicator
        online={online}
        pendingSync={pendingSync}
        syncStatus={syncStatus}
        householdId={householdId}
      />

      <View style={[styles.row, { alignItems: 'flex-start', marginBottom: 4 }]}>
        <View style={styles.grow}>
          <Text style={styles.dateLabel}>{dateLabel}</Text>
          <Text style={[styles.h1, { marginTop: 4 }]}>{greeting},{'\n'}Gabriel</Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 10 }}>
          <AvatarPair />
          <Press onPress={() => go({ name: 'busca' })} accessibilityLabel="Busca global">
            <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.75)', alignItems: 'center', justifyContent: 'center', ...theme.shadow }}>
              <Search size={19} color={theme.graphite} strokeWidth={2.1} />
            </View>
          </Press>
        </View>
      </View>

      {priorityItem ? (
        <Card
          delay={30}
          style={{
            backgroundColor: '#FFFFFF',
            borderWidth: 1,
            borderColor: 'rgba(58,58,60,0.10)',
            paddingVertical: 18,
            paddingHorizontal: 18,
            shadowOpacity: 0.09,
            shadowRadius: 16,
          }}
        >
          <View style={[styles.row, { marginBottom: 10, justifyContent: 'space-between' }]}>
            <View style={[styles.row, { gap: 6 }]}>
              <Pill label={priorityItem.kind === 'event' ? 'Próximo compromisso' : 'Prioridade de hoje'} tone="graphite" />
              {priorityItem.time ? (
                <View style={[styles.row, { gap: 4 }]}>
                  <Clock size={12.5} color={theme.graphiteSoft} strokeWidth={2.2} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.graphiteSoft }}>{priorityItem.time}</Text>
                </View>
              ) : null}
            </View>
            {priorityItem.assignee !== 'both' ? <Avatar person={priorityItem.assignee} size={26} /> : <AvatarPair size={26} />}
          </View>

          <View style={[styles.row, { gap: 14 }]}>
            <CheckCircle done={priorityItem.status === 'done'} size={30} onPress={() => toggleReminder(priorityItem.id)} />
            <Press onPress={() => openReminder(priorityItem.id)} containerStyle={styles.grow}>
              <View>
                <Text style={{ fontSize: 18, fontWeight: '800', color: theme.text, letterSpacing: -0.4 }}>
                  {priorityItem.title}
                </Text>
                <Text style={[styles.sub, { fontSize: 13, marginTop: 3 }]}>
                  {[priorityItem.place, priorityItem.note, priorityItem.remindBefore ? `avisar ${priorityItem.remindBefore}` : null]
                    .filter(Boolean)
                    .join(' · ') || 'Toque para ver detalhes'}
                </Text>
              </View>
            </Press>
            <ChevronRight size={20} color={theme.warmGray} />
          </View>
        </Card>
      ) : null}

      <Card delay={60}>
        <View style={styles.row}>
          <DayRing progress={progress} />
          <View style={styles.grow}>
            <Text style={{ fontSize: 17, fontWeight: '700', color: theme.text, letterSpacing: -0.3 }}>
              {todayItems.length === 0 ? 'Dia livre por aqui' : progress >= 1 ? 'Dia fechado. Vocês arrasaram.' : 'Vocês estão no ritmo'}
            </Text>
            <Text style={styles.sub}>
              {todayItems.length === 0
                ? 'Nada marcado para hoje ainda.'
                : `${done} de ${todayItems.length} feitos hoje.${todayItems.length - done > 0 ? ` Faltam ${todayItems.length - done}.` : ''}`}
            </Text>
            {dueTomorrow ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                <Pill label={`Vence: ${dueTomorrow.title.replace('Renovar ', '')}`} tone="red" />
              </View>
            ) : null}
          </View>
        </View>
      </Card>

      <Card delay={120}>
        <View style={[styles.row, { marginBottom: 4 }]}>
          <Text style={[styles.section, { marginBottom: 0, flex: 1 }]}>
            {priorityItem ? 'Restante do dia' : 'Tarefas de hoje'}
          </Text>
          <Press onPress={() => setTab('lembretes')}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: theme.graphite }}>Ver todas</Text>
          </Press>
        </View>

        {todayItems.length === 0 ? (
          <EmptyState
            title="Seu dia está aberto"
            subtitle="Crie a primeira tarefa ou compromisso para começar no ritmo."
            actionLabel="Criar primeira tarefa"
            onAction={() => setQuickAdd(true)}
          />
        ) : remainingTasks.length === 0 ? (
          <Text style={[styles.sub, { paddingVertical: 10 }]}>
            Sem outros itens para hoje — só o destaque acima.
          </Text>
        ) : (
          remainingTasks.map((r, idx) => (
            <View
              key={r.id}
              style={[
                styles.row,
                { paddingVertical: 10 },
                idx > 0 && styles.hairline,
              ]}
            >
              <CheckCircle done={r.status === 'done'} onPress={() => toggleReminder(r.id)} />
              <Press onPress={() => openReminder(r.id)} containerStyle={styles.grow}>
                <View>
                  <Text style={[styles.title, r.status === 'done' && styles.strike]}>{r.title}</Text>
                  <Text style={styles.sub}>
                    {r.status === 'done' && r.completedBy
                      ? `Feito por ${people[r.completedBy].name} · ${r.completedLabel ?? ''}`
                      : [r.time, r.note].filter(Boolean).join(' · ') || 'Hoje · sem hora'}
                  </Text>
                </View>
              </Press>
              {r.assignee !== 'both' ? <Avatar person={r.assignee} size={28} /> : <AvatarPair size={28} />}
            </View>
          ))
        )}
      </Card>

      <Press onPress={() => setTab('compras')}>
        <Card delay={180}>
          <View style={styles.row}>
            <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: theme.greenSoft, alignItems: 'center', justifyContent: 'center' }}>
              <ShoppingBasket size={21} color={theme.green} strokeWidth={1.9} />
            </View>
            <View style={styles.grow}>
              <Text style={styles.title}>Mercado da semana</Text>
              <Text style={styles.sub}>{mercado.length === 0 ? 'Lista vazia — adicione o que falta em Compras.' : `${inCart} de ${mercado.length} no carrinho`}</Text>
            </View>
            {householdId && mercado.length > 0 ? <Pill label="Ao vivo" tone="green" /> : null}
          </View>
          <View style={{ marginTop: 12 }}>
            <ProgressBar value={mercado.length ? inCart / mercado.length : 0} />
          </View>
        </Card>
      </Press>

      <Press onPress={() => go({ name: 'resumo' })}>
        <Card delay={240} style={{ backgroundColor: theme.graphite }}>
          <Text style={{ color: theme.warmGray, fontSize: 11, fontWeight: '800', letterSpacing: 1.1 }}>RESUMO DA SEMANA</Text>
          <Text style={{ color: '#fff', fontSize: 17, fontWeight: '700', marginTop: 5, letterSpacing: -0.3 }}>
            Ver como foi a semana de vocês
          </Text>
          <Text style={{ color: '#C9C4BB', fontSize: 12.5, marginTop: 3 }}>
            O que fecharam, gasto de mercado e o que ficou.
          </Text>
        </Card>
      </Press>
    </ScrollView>
  );
}
