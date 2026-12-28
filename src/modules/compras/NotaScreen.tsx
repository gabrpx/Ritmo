import { ChevronLeft, CircleCheck, Store, TriangleAlert } from 'lucide-react-native';
import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Card, CategoryTile, EmptyState, Pill, Press, PrimaryButton, SectionLabel, styles } from '../../core/components';
import { fmtBRL, theme } from '../../core/theme';
import { ReceiptItem } from '../../core/types';
import { useNav, useRitmo } from '../../data/store';

function ReceiptRow({ item, keepOfflist, onToggleOfflist }: {
  item: ReceiptItem; keepOfflist?: boolean; onToggleOfflist?: () => void;
}) {
  const lowConfidence = item.confidence < 0.92 && item.match === 'listed';
  return (
    <View style={[styles.row, { paddingVertical: 9 }]}>
      <CategoryTile category={item.match === 'offlist' ? 'Mercearia' : 'Hortifruti'} size={38} />
      <View style={styles.grow}>
        <Text style={[styles.title, item.match === 'notbought' && styles.strike]}>{item.name}</Text>
        <Text style={styles.sub}>
          {item.match === 'notbought'
            ? 'Fica na lista para a próxima'
            : `${item.quantity} ${item.unit} × ${fmtBRL(item.unitPriceCents)}`}
        </Text>
        {lowConfidence ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 }}>
            <TriangleAlert size={13} color={theme.amber} />
            <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.amber }}>Confira este item</Text>
          </View>
        ) : null}
      </View>
      {item.match === 'offlist' && onToggleOfflist ? (
        <Press onPress={onToggleOfflist}>
          <Pill label={keepOfflist ? 'Vai registrar' : 'Registrar?'} tone={keepOfflist ? 'graphite' : 'neutral'} />
        </Press>
      ) : item.match !== 'notbought' ? (
        <Text style={{ fontSize: 15, fontWeight: '700', color: theme.text }}>{fmtBRL(item.totalCents)}</Text>
      ) : <Pill label="Não comprado" />}
    </View>
  );
}

export function NotaScreen({ receiptId }: { receiptId: string }) {
  const receipt = useRitmo((s) => s.receipts.find((r) => r.id === receiptId));
  const confirmReceipt = useRitmo((s) => s.confirmReceipt);
  const { back, setTab, showToast } = useNav();
  const [keepOfflist, setKeepOfflist] = useState(true);
  const [editing, setEditing] = useState(false);

  if (!receipt) {
    return (
      <View style={{ padding: 20 }}>
        <EmptyState kind="error" title="Nota não encontrada" subtitle="Ela pode já ter sido conferida." actionLabel="Voltar" onAction={back} />
      </View>
    );
  }
  const listed = receipt.items.filter((i) => i.match === 'listed');
  const offlist = receipt.items.filter((i) => i.match === 'offlist');
  const notBought = receipt.items.filter((i) => i.match === 'notbought');
  const itemsSum = receipt.items.reduce((acc, i) => acc + i.totalCents, 0);
  const reconciles = itemsSum === receipt.totalCents;
  const confirmed = receipt.status === 'confirmed';

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 60, gap: 12 }} showsVerticalScrollIndicator={false}>
      <View style={styles.row}>
        <Press onPress={back} accessibilityLabel="Voltar">
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.8)', alignItems: 'center', justifyContent: 'center', ...theme.shadow }}>
            <ChevronLeft size={20} color={theme.graphite} />
          </View>
        </Press>
        <Text style={[styles.h1, styles.grow, { fontSize: 27 }]}>Conferir nota</Text>
        {confirmed ? <Pill label="Registrada" tone="green" /> : <Pill label="Aguardando você" tone="amber" />}
      </View>

      <Card>
        <View style={styles.row}>
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: theme.surfaceSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Store size={21} color={theme.graphiteSoft} />
          </View>
          <View style={styles.grow}>
            <Text style={styles.title}>{receipt.store}</Text>
            <Text style={styles.sub}>{receipt.dateLabel} · lida da foto da nota</Text>
          </View>
          <Text style={{ fontSize: 19, fontWeight: '800', color: theme.text }}>{fmtBRL(receipt.totalCents)}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 }}>
          {reconciles ? <CircleCheck size={16} color={theme.green} /> : <TriangleAlert size={16} color={theme.red} />}
          <Text style={{ fontSize: 12.5, fontWeight: '700', color: reconciles ? theme.green : theme.red }}>
            {reconciles
              ? `Soma dos itens fecha com o total: ${fmtBRL(itemsSum)}`
              : `Diferença de ${fmtBRL(Math.abs(receipt.totalCents - itemsSum))} — confira antes de confirmar`}
          </Text>
        </View>
      </Card>

      <Card>
        <SectionLabel>Comprado como listado</SectionLabel>
        {listed.map((item) => <ReceiptRow key={item.name} item={item} />)}
      </Card>

      {offlist.length > 0 && (
        <Card>
          <SectionLabel>Fora da lista</SectionLabel>
          {offlist.map((item) => (
            <ReceiptRow key={item.name} item={item} keepOfflist={keepOfflist} onToggleOfflist={() => setKeepOfflist(!keepOfflist)} />
          ))}
          <Text style={[styles.sub, { marginTop: 6 }]}>Toque para decidir se entra no histórico de preços.</Text>
        </Card>
      )}

      {notBought.length > 0 && (
        <Card>
          <SectionLabel>Listado e não comprado</SectionLabel>
          {notBought.map((item) => <ReceiptRow key={item.name} item={item} />)}
        </Card>
      )}

      {editing && !confirmed ? (
        <Card>
          <SectionLabel>Editar itens</SectionLabel>
          <Text style={styles.sub}>
            Na versão com backend, aqui você corrige nome, quantidade e preço item a item antes de confirmar.
            Nesta v1, use o toque em “Fora da lista” para incluir ou excluir o item extra.
          </Text>
          <PrimaryButton secondary label="Pronto" onPress={() => setEditing(false)} />
        </Card>
      ) : null}

      {!confirmed ? (
        <>
          <PrimaryButton
            label="Confirmar e registrar despesa"
            onPress={() => {
              confirmReceipt(receipt.id);
              showToast(`Despesa de ${fmtBRL(receipt.totalCents)} registrada na conta conjunta.`);
              setTab('compras');
            }}
          />
          <PrimaryButton secondary label="Editar itens" onPress={() => setEditing(true)} />
          <Text style={[styles.sub, { textAlign: 'center' }]}>Nada é salvo sem a sua confirmação.</Text>
        </>
      ) : (
        <PrimaryButton label="Voltar para Compras" onPress={() => setTab('compras')} />
      )}
    </ScrollView>
  );
}
