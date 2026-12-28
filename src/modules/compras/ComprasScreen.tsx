import { ChevronDown, ChevronRight, Minus, Plus, ScanLine } from 'lucide-react-native';
import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import catalog from '../../data/catalogo.json';
import {
  Avatar, Card, CategoryTile, CheckCircle, EmptyState, Pill, Press, PrimaryButton, ProgressBar, SectionLabel, Sheet, styles,
} from '../../core/components';
import { ITEM_ENTERING, ITEM_EXITING, LIST_LAYOUT } from '../../core/motion';
import { SwipeableRow } from '../../core/SwipeableRow';
import { fmtBRL, normalize, theme } from '../../core/theme';
import { ShoppingItem, people } from '../../core/types';
import { useNav, useRitmo } from '../../data/store';

interface CatalogProduct { id: string; name: string; category: string; icon: string; defaultUnit: string; synonyms: string[] }
const products = catalog.items as CatalogProduct[];

export function searchCatalog(query: string, limit = 6): CatalogProduct[] {
  const q = normalize(query);
  if (q.length < 2) return [];
  return products
    .filter((p) => normalize(p.name).includes(q) || p.synonyms.some((s) => normalize(s).includes(q)))
    .sort((a, b) => Number(normalize(b.name).startsWith(q)) - Number(normalize(a.name).startsWith(q)))
    .slice(0, limit);
}

function ItemRow({ item, large = false, showDivider = false }: { item: ShoppingItem; large?: boolean; showDivider?: boolean }) {
  const updateItem = useRitmo((s) => s.updateItem);
  const removeItem = useRitmo((s) => s.removeItem);
  const openItem = useNav((s) => s.openItem);
  const showToast = useNav((s) => s.showToast);
  const inCart = item.status === 'in_cart' || item.status === 'bought';

  const toggleCart = () => updateItem(item.id, { status: inCart ? 'missing' : 'in_cart' });
  const handleRemove = () => {
    removeItem(item.id);
    showToast(`${item.name} removido da lista.`);
  };

  return (
    <Animated.View
      layout={LIST_LAYOUT}
      entering={ITEM_ENTERING}
      exiting={ITEM_EXITING}
      style={showDivider ? styles.hairline : undefined}
    >
      <SwipeableRow
        onSwipeRight={toggleCart}
        onSwipeLeft={handleRemove}
        rightDone={inCart}
        rightLabel={inCart ? 'Voltar' : 'No carrinho'}
        leftLabel="Remover"
      >
        <View style={[styles.row, { paddingVertical: large ? 13 : 9 }]}>
          <CheckCircle
            done={inCart} size={large ? 34 : 28}
            onPress={toggleCart}
          />
          <CategoryTile category={item.category} size={large ? 48 : 42} />
          <Press onPress={() => openItem(item.id)} containerStyle={styles.grow}>
            <View>
              <Text style={[styles.title, large && { fontSize: 18 }, inCart && styles.strike]}>{item.name}</Text>
              <Text style={styles.sub}>
                {item.quantity} {item.unit} · {item.category}
                {item.lastPriceCents ? ` · última vez ${fmtBRL(item.lastPriceCents)}` : ''}
              </Text>
            </View>
          </Press>
          <Avatar person={item.addedBy} size={26} />
        </View>
      </SwipeableRow>
    </Animated.View>
  );
}

export function ComprasScreen() {
  const { lists, items, addItem, receipts, householdId } = useRitmo();
  const { go, showToast } = useNav();
  const [listId, setListId] = useState('mercado');
  const [query, setQuery] = useState('');
  const [showCart, setShowCart] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const suggestions = useMemo(() => searchCatalog(query), [query]);
  const listItems = items.filter((i) => i.listId === listId && i.status !== 'bought');
  const missing = listItems.filter((i) => i.status === 'missing');
  const inCart = listItems.filter((i) => i.status === 'in_cart');
  const byCategory = useMemo(() => {
    const groups = new Map<string, ShoppingItem[]>();
    missing.forEach((i) => groups.set(i.category, [...(groups.get(i.category) ?? []), i]));
    return [...groups.entries()];
  }, [missing]);
  const pendingReceipt = receipts.find((r) => r.status === 'pending_review');

  const addFromCatalog = (p: CatalogProduct) => {
    addItem({ name: p.name, category: p.category, unit: p.defaultUnit, listId, productId: p.id });
    setQuery('');
    showToast(`${p.name} entrou na lista.`);
  };
  const addCustom = () => {
    if (!query.trim()) return;
    addItem({ name: query.trim().replace(/^./, (c) => c.toUpperCase()), category: 'Mercearia', listId });
    setQuery('');
    showToast('Item criado e adicionado ao catálogo da casa.');
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 130, gap: 12 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <Text style={styles.h1}>Compras</Text>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {lists.map((list) => (
          <Press key={list.id} onPress={() => setListId(list.id)}>
            <View style={{
              paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999,
              backgroundColor: listId === list.id ? theme.graphite : 'rgba(255,255,255,0.8)',
              ...theme.shadow,
            }}>
              <Text style={{ fontWeight: '700', fontSize: 14, color: listId === list.id ? '#fff' : theme.graphiteSoft }}>{list.name}</Text>
            </View>
          </Press>
        ))}
      </View>

      <Card>
        <View style={styles.row}>
          <View style={styles.grow}>
            <Text style={{ fontSize: 17, fontWeight: '700', color: theme.text }}>
              {inCart.length} de {listItems.length} no carrinho
            </Text>
            <Text style={styles.sub}>Sem preço estimado — preço só o real, da nota.</Text>
          </View>
          {householdId ? <Pill label="Ao vivo" tone="green" /> : null}
        </View>
        <View style={{ marginTop: 12 }}>
          <ProgressBar value={listItems.length ? inCart.length / listItems.length : 0} />
        </View>
        <PrimaryButton label="Modo mercado" onPress={() => go({ name: 'mercado', listId })} />
      </Card>

      {pendingReceipt ? (
        <Press onPress={() => go({ name: 'nota', receiptId: pendingReceipt.id })}>
          <Card style={{ backgroundColor: theme.amberSoft }}>
            <View style={styles.row}>
              <ScanLine size={22} color={theme.amber} />
              <View style={styles.grow}>
                <Text style={[styles.title, { color: '#5C4306' }]}>Nota fiscal para conferir</Text>
                <Text style={[styles.sub, { color: theme.amber }]}>{pendingReceipt.store} · {pendingReceipt.dateLabel} · {fmtBRL(pendingReceipt.totalCents)}</Text>
              </View>
              <ChevronRight size={20} color={theme.amber} />
            </View>
          </Card>
        </Press>
      ) : null}

      <View>
        <TextInput
          ref={inputRef}
          value={query} onChangeText={setQuery} placeholder="Adicionar item…"
          placeholderTextColor={theme.faint} style={styles.input} returnKeyType="done" onSubmitEditing={addCustom}
        />
        {query.trim().length >= 2 && (
          <Card style={{ marginTop: 8, paddingVertical: 6 }}>
            {suggestions.map((p) => (
              <Press key={p.id} onPress={() => addFromCatalog(p)}>
                <View style={[styles.row, { paddingVertical: 8 }]}>
                  <CategoryTile category={p.category} size={36} />
                  <View style={styles.grow}>
                    <Text style={styles.title}>{p.name}</Text>
                    <Text style={styles.sub}>{p.category} · {p.defaultUnit}</Text>
                  </View>
                  <Plus size={18} color={theme.graphite} />
                </View>
              </Press>
            ))}
            <Press onPress={addCustom}>
              <View style={[styles.row, { paddingVertical: 10 }]}>
                <Plus size={18} color={theme.graphite} />
                <Text style={[styles.title, { color: theme.graphite }]}>Criar “{query.trim()}”</Text>
              </View>
            </Press>
          </Card>
        )}
      </View>

      {byCategory.length === 0 && inCart.length === 0 ? (
        <Card>
          <EmptyState
            title="Lista vazia"
            subtitle="Busque no catálogo acima ou adicione o primeiro item desta lista."
            actionLabel="Adicionar primeiro item"
            onAction={() => inputRef.current?.focus()}
          />
        </Card>
      ) : byCategory.map(([category, group]) => (
        <Card key={category}>
          <SectionLabel>{category}</SectionLabel>
          {group.map((item, idx) => <ItemRow key={item.id} item={item} showDivider={idx > 0} />)}
        </Card>
      ))}

      {inCart.length > 0 && (
        <Card>
          <Press onPress={() => setShowCart(!showCart)}>
            <View style={styles.row}>
              <Text style={[styles.title, styles.grow]}>No carrinho ({inCart.length})</Text>
              <ChevronDown size={19} color={theme.muted} style={{ transform: [{ rotate: showCart ? '180deg' : '0deg' }] }} />
            </View>
          </Press>
          {showCart && inCart.map((item, idx) => <ItemRow key={item.id} item={item} showDivider={idx > 0} />)}
        </Card>
      )}
    </ScrollView>
  );
}

export function MercadoScreen({ listId }: { listId: string }) {
  const items = useRitmo((s) => s.items);
  const receipts = useRitmo((s) => s.receipts);
  const householdId = useRitmo((s) => s.householdId);
  const { back, go, showToast } = useNav();
  const listItems = items.filter((i) => i.listId === listId && i.status !== 'bought');
  const missing = listItems.filter((i) => i.status === 'missing');
  const inCart = listItems.filter((i) => i.status === 'in_cart');
  const groups = useMemo(() => {
    const map = new Map<string, ShoppingItem[]>();
    missing.forEach((i) => map.set(i.category, [...(map.get(i.category) ?? []), i]));
    return [...map.entries()];
  }, [missing]);
  const pendingReceipt = receipts.find((r) => r.status === 'pending_review');

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 60, gap: 12 }} showsVerticalScrollIndicator={false}>
      <View style={styles.row}>
        <Press onPress={back} accessibilityLabel="Voltar">
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.8)', alignItems: 'center', justifyContent: 'center', ...theme.shadow }}>
            <ChevronRight size={20} color={theme.graphite} style={{ transform: [{ rotate: '180deg' }] }} />
          </View>
        </Press>
        <View style={styles.grow}>
          <Text style={[styles.h1, { fontSize: 26 }]}>Modo mercado</Text>
          <Text style={styles.sub}>Faltam {missing.length} itens · {inCart.length} no carrinho</Text>
        </View>
        {householdId ? <Pill label="Ao vivo" tone="green" /> : null}
      </View>
      <ProgressBar value={listItems.length ? inCart.length / listItems.length : 0} height={9} />

      {groups.length === 0 ? (
        <Card>
          <EmptyState title="Tudo no carrinho" subtitle="Finalize a compra ou escaneie a nota fiscal para registrar os preços reais." />
        </Card>
      ) : groups.map(([category, group]) => (
        <Card key={category}>
          <SectionLabel>{category}</SectionLabel>
          {group.map((item, idx) => <ItemRow key={item.id} item={item} large showDivider={idx > 0} />)}
        </Card>
      ))}

      <PrimaryButton label="Finalizar compra" onPress={() => { back(); showToast('Compra finalizada. Escaneie a nota para fechar os preços.'); }} />
      <PrimaryButton
        secondary label="Escanear nota fiscal"
        onPress={() => pendingReceipt ? go({ name: 'nota', receiptId: pendingReceipt.id }) : showToast('Nenhuma nota pendente agora.')}
      />
    </ScrollView>
  );
}

export function ItemDetailSheet() {
  const id = useNav((s) => s.itemDetailId);
  const openItem = useNav((s) => s.openItem);
  const showToast = useNav((s) => s.showToast);
  const item = useRitmo((s) => s.items.find((i) => i.id === id));
  const { updateItem, removeItem } = useRitmo();
  if (!item) return <Sheet visible={false} onClose={() => openItem(null)}><View /></Sheet>;
  const inCart = item.status !== 'missing';

  return (
    <Sheet visible onClose={() => openItem(null)}>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        <View style={styles.row}>
          <CategoryTile category={item.category} size={54} />
          <View style={styles.grow}>
            <Text style={{ fontSize: 22, fontWeight: '800', letterSpacing: -0.5, color: theme.text }}>{item.name}</Text>
            <Text style={styles.sub}>{item.category}</Text>
          </View>
          <Avatar person={item.addedBy} size={34} />
        </View>

        <View style={[styles.row, { marginTop: 18, justifyContent: 'space-between' }]}>
          <Text style={styles.title}>Quantidade</Text>
          <View style={[styles.row, { gap: 14, backgroundColor: theme.surfaceSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 }]}>
            <Press onPress={() => updateItem(item.id, { quantity: Math.max(1, item.quantity - 1) })} accessibilityLabel="Diminuir">
              <Minus size={19} color={theme.graphite} />
            </Press>
            <Text style={{ fontSize: 16, fontWeight: '800', minWidth: 52, textAlign: 'center', color: theme.text }}>
              {item.quantity} {item.unit}
            </Text>
            <Press onPress={() => updateItem(item.id, { quantity: item.quantity + 1 })} accessibilityLabel="Aumentar">
              <Plus size={19} color={theme.graphite} />
            </Press>
          </View>
        </View>

        <View style={{ marginTop: 14, gap: 2 }}>
          <Text style={styles.sub}>Adicionado por {people[item.addedBy].name}</Text>
          {item.lastPriceCents ? (
            <Text style={styles.sub}>
              Última compra: {item.lastBoughtLabel} · {fmtBRL(item.lastPriceCents)}/{item.unit} · {item.lastStore}
            </Text>
          ) : <Text style={styles.sub}>Ainda sem preço real registrado — ele nasce da nota fiscal.</Text>}
          <Text style={styles.sub}>Comprado {item.purchaseCount} {item.purchaseCount === 1 ? 'vez' : 'vezes'} por vocês</Text>
          {item.note ? <Text style={[styles.sub, { marginTop: 6 }]}>Nota: {item.note}</Text> : null}
        </View>

        <PrimaryButton
          label={inCart ? 'Voltar para a lista' : 'Marcar no carrinho'}
          onPress={() => { updateItem(item.id, { status: inCart ? 'missing' : 'in_cart' }); openItem(null); }}
        />
        <PrimaryButton secondary label="Remover da lista" onPress={() => { removeItem(item.id); openItem(null); showToast('Item removido.'); }} />
      </ScrollView>
    </Sheet>
  );
}
