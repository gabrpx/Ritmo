import { ChevronRight, CloudUpload, Search, ShoppingBasket, WifiOff } from 'lucide-react-native';
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import {
  Avatar, AvatarPair, Card, CheckCircle, DayRing, Pill, Press, ProgressBar, styles,
} from '../../core/components';
import { theme } from '../../core/theme';
import { dateKey, people } from '../../core/types';
import { useNav, useRitmo } from '../../data/store';

export function HojeScreen() {
  const { reminders, items, online, pendingSync, toggleReminder, syncStatus, householdId } = useRitmo();
  const { setTab, go, openReminder } = useNav();
  const todayKey = dateKey(new Date());
  const todayItems = reminders.filter((r) => r.date === todayKey);
  const done = todayItems.filter((r) => r.status === 'done').length;
  const progress = todayItems.length ? done / todayItems.length : 0;
  const nextEvent = reminders
    .filter((r) => r.status === 'open' && r.kind === 'event' && r.date === todayKey)
    .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''))[0];
  const dueTomorrow = reminders.filter((r) => r.status === 'open' && r.date && r.date > todayKey)
    .sort((a, b) => (a.date! + (a.time ?? '')).localeCompare(b.date! + (b.time ?? '')))[0];
  const openTasks = todayItems.filter((r) => r.kind === 'task').slice(0, 3);
  const mercado = items.filter((i) => i.listId === 'mercado' && i.status !== 'bought');
  const inCart = mercado.filter((i) => i.status === 'in_cart').length;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const dateLabel = new Date().toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'long' }).replace('.', '');

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 130, gap: 12 }} showsVerticalScrollIndicator={false}>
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

      <View style={[styles.row, { gap: 7, marginBottom: 2 }]}>
        {online ? (
          <>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#2FA84F' }} />
            <Text style={{ fontSize: 12.5, color: theme.muted, fontWeight: '600' }}>
              {!householdId ? 'Modo local · neste aparelho'
                : syncStatus === 'syncing' ? 'Sincronizando…'
                : syncStatus === 'error' ? 'Erro ao sincronizar · tentará de novo'
                : pendingSync ? `${pendingSync} aguardando sincronia`
                : 'Sincronizado agora'}
            </Text>
          </>
        ) : (
          <>
            <WifiOff size={14} color={theme.amber} />
            <Text style={{ fontSize: 12.5, color: theme.amber, fontWeight: '700' }}>
              Sem internet — salvo no aparelho{pendingSync ? ` · ${pendingSync} aguardando` : ''}
            </Text>
            {pendingSync ? <CloudUpload size={14} color={theme.amber} /> : null}
          </>
        )}
      </View>

      <Card delay={40}>
        <View style={styles.row}>
          <DayRing progress={progress} />
          <View style={styles.grow}>
            <Text style={{ fontSize: 17, fontWeight: '700', color: theme.text, letterSpacing: -0.3 }}>
              {todayItems.length === 0 ? 'Dia livre por aqui' : progress >= 1 ? 'Dia fechado. Vocês arrasaram.' : 'Vocês estão no ritmo'}
            </Text>
            <Text style={styles.sub}>
              {todayItems.length === 0
                ? 'Nada marcado para hoje. Toque no + para criar a primeira tarefa.'
                : `${done} de ${todayItems.length} feitos hoje.${todayItems.length - done > 0 ? ` Faltam ${todayItems.length - done}.` : ''}`}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
              {nextEvent ? <Pill label={`${nextEvent.time} · ${nextEvent.title}`} /> : null}
              {dueTomorrow ? <Pill label={`Vence: ${dueTomorrow.title.replace('Renovar ', '')}`} tone="red" /> : null}
            </View>
          </View>
        </View>
      </Card>

      {nextEvent ? (
        <Press onPress={() => openReminder(nextEvent.id)}>
          <Card delay={100}>
            <Text style={[styles.section, { marginBottom: 6 }]}>A seguir · {nextEvent.time}</Text>
            <View style={styles.row}>
              <View style={styles.grow}>
                <Text style={styles.title}>{nextEvent.title}</Text>
                <Text style={styles.sub}>
                  {nextEvent.place ? `${nextEvent.place} · ` : ''}avisar {nextEvent.remindBefore ?? 'antes'}
                </Text>
              </View>
              {nextEvent.assignee !== 'both' ? <Avatar person={nextEvent.assignee} /> : <AvatarPair size={30} />}
              <ChevronRight size={20} color={theme.warmGray} />
            </View>
          </Card>
        </Press>
      ) : null}

      <Card delay={160}>
        <View style={[styles.row, { marginBottom: 4 }]}>
          <Text style={[styles.section, { marginBottom: 0, flex: 1 }]}>Tarefas de hoje</Text>
          <Press onPress={() => setTab('lembretes')}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: theme.graphite }}>Ver todas</Text>
          </Press>
        </View>
        {openTasks.length === 0 ? (
          <Text style={[styles.sub, { paddingVertical: 10 }]}>Nenhuma tarefa hoje. Crie em Lembretes ou pelo botão +.</Text>
        ) : null}
        {openTasks.map((r, idx) => (
          <View key={r.id} style={[styles.row, { paddingVertical: 9 }, idx > 0 && { borderTopWidth: 1, borderTopColor: '#F0EDE6' }]}>
            <CheckCircle done={r.status === 'done'} onPress={() => toggleReminder(r.id)} />
            <Press onPress={() => openReminder(r.id)} containerStyle={styles.grow}>
              <View>
                <Text style={[styles.title, r.status === 'done' && styles.strike]}>{r.title}</Text>
                <Text style={styles.sub}>
                  {r.status === 'done' && r.completedBy
                    ? `Feito por ${people[r.completedBy].name} · ${r.completedLabel ?? ''}`
                    : r.note ?? 'Hoje · sem hora'}
                </Text>
              </View>
            </Press>
            {r.assignee !== 'both' ? <Avatar person={r.assignee} size={28} /> : <AvatarPair size={28} />}
          </View>
        ))}
      </Card>

      <Press onPress={() => setTab('compras')}>
        <Card delay={220}>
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
        <Card delay={280} style={{ backgroundColor: theme.graphite }}>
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
