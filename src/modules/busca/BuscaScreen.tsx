import { ChevronLeft, ReceiptText } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import {
  Avatar, Card, CategoryTile, EmptyState, Pill, Press, SectionLabel, styles,
} from '../../core/components';
import { fmtBRL, normalize, theme } from '../../core/theme';
import { useNav, useRitmo } from '../../data/store';

export function BuscaScreen() {
  const { reminders, items, receipts, expenses } = useRitmo();
  const { back, openReminder, openItem, go, setTab } = useNav();
  const [query, setQuery] = useState('');
  const q = normalize(query);
  const foundReminders = useMemo(
    () => (q ? reminders.filter((r) => normalize(r.title).includes(q)) : reminders.slice(0, 3)),
    [q, reminders],
  );
  const foundItems = useMemo(
    () => (q ? items.filter((i) => normalize(i.name).includes(q) || normalize(i.category).includes(q)) : []),
    [q, items],
  );
  const foundReceipts = useMemo(
    () => (q ? receipts.filter((r) => normalize(r.store).includes(q)) : receipts),
    [q, receipts],
  );
  const nothing = q && !foundReminders.length && !foundItems.length && !foundReceipts.length;

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 60, gap: 12 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <View style={styles.row}>
        <Press onPress={back} accessibilityLabel="Voltar">
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.8)', alignItems: 'center', justifyContent: 'center', ...theme.shadow }}>
            <ChevronLeft size={20} color={theme.graphite} />
          </View>
        </Press>
        <Text style={[styles.h1, styles.grow, { fontSize: 27 }]}>Buscar</Text>
      </View>
      <TextInput
        autoFocus value={query} onChangeText={setQuery}
        placeholder="Tarefa, item, mercado, nota…"
        placeholderTextColor={theme.faint} style={styles.input} returnKeyType="search"
      />
      {!q && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {['mercado', 'farmácia', 'casa'].map((term) => (
            <Press key={term} onPress={() => setQuery(term)}>
              <Pill label={term} />
            </Press>
          ))}
        </View>
      )}

      {nothing ? (
        <Card>
          <EmptyState kind="search" title={`Nada para “${query}”`} subtitle="Tente outro termo — a busca ignora acentos." />
        </Card>
      ) : (
        <>
          {foundReminders.length > 0 && (
            <Card>
              <SectionLabel>{q ? 'Lembretes' : 'Recentes'}</SectionLabel>
              {foundReminders.map((r) => (
                <Press key={r.id} onPress={() => openReminder(r.id)}>
                  <View style={[styles.row, { paddingVertical: 9 }]}>
                    <View style={styles.grow}>
                      <Text style={[styles.title, r.status === 'done' && styles.strike]}>{r.title}</Text>
                      <Text style={styles.sub}>{[r.date, r.time].filter(Boolean).join(' · ') || 'Sem data'}</Text>
                    </View>
                    {r.assignee !== 'both' ? <Avatar person={r.assignee} size={28} /> : null}
                  </View>
                </Press>
              ))}
            </Card>
          )}
          {foundItems.length > 0 && (
            <Card>
              <SectionLabel>Compras</SectionLabel>
              {foundItems.map((item) => (
                <Press key={item.id} onPress={() => openItem(item.id)}>
                  <View style={[styles.row, { paddingVertical: 8 }]}>
                    <CategoryTile category={item.category} size={38} />
                    <View style={styles.grow}>
                      <Text style={styles.title}>{item.name}</Text>
                      <Text style={styles.sub}>{item.quantity} {item.unit} · {item.category}</Text>
                    </View>
                    <Avatar person={item.addedBy} size={26} />
                  </View>
                </Press>
              ))}
            </Card>
          )}
          {foundReceipts.length > 0 && (
            <Card>
              <SectionLabel>Notas fiscais</SectionLabel>
              {foundReceipts.map((receipt) => (
                <Press key={receipt.id} onPress={() => go({ name: 'nota', receiptId: receipt.id })}>
                  <View style={[styles.row, { paddingVertical: 9 }]}>
                    <ReceiptText size={21} color={theme.graphiteSoft} />
                    <View style={styles.grow}>
                      <Text style={styles.title}>{receipt.store}</Text>
                      <Text style={styles.sub}>{receipt.dateLabel} · {receipt.status === 'confirmed' ? 'registrada' : 'para conferir'}</Text>
                    </View>
                    <Text style={{ fontWeight: '800', color: theme.text }}>{fmtBRL(receipt.totalCents)}</Text>
                  </View>
                </Press>
              ))}
              {expenses.slice(0, 2).map((e) => (
                <Press key={e.id} onPress={() => setTab('compras')}>
                  <View style={[styles.row, { paddingVertical: 9 }]}>
                    <ReceiptText size={21} color={theme.faint} />
                    <View style={styles.grow}>
                      <Text style={styles.title}>{e.description}</Text>
                      <Text style={styles.sub}>Despesa registrada · {e.dateLabel}</Text>
                    </View>
                    <Text style={{ fontWeight: '800', color: theme.text }}>{fmtBRL(e.amountCents)}</Text>
                  </View>
                </Press>
              ))}
            </Card>
          )}
        </>
      )}
    </ScrollView>
  );
}
