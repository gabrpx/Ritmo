import { BlurView } from 'expo-blur';
import { Bell, CalendarCheck2, Ellipsis, House, Plus, ShoppingBasket, TicketPercent } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Dimensions, Platform, Text, TextInput, View } from 'react-native';
import Animated, {
  FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withSpring,
} from 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Card, DayRing, LivingBackground, Press, PrimaryButton, Sheet, styles,
} from './src/core/components';
import { SPRING_SNAPPY } from './src/core/motion';
import { theme } from './src/core/theme';
import { TabId } from './src/core/types';
import { useNav, useRitmo } from './src/data/store';
import { acceptInvite, initBackend, signInWithGoogle } from './src/backend/auth';
import { isBackendConfigured } from './src/backend/supabase';
import { BuscaScreen } from './src/modules/busca/BuscaScreen';
import { ComprasScreen, ItemDetailSheet, MercadoScreen } from './src/modules/compras/ComprasScreen';
import { NotaScreen } from './src/modules/compras/NotaScreen';
import { HojeScreen } from './src/modules/hoje/HojeScreen';
import { CalendarioScreen } from './src/modules/lembretes/CalendarioScreen';
import { LembretesScreen, ReminderDetailSheet } from './src/modules/lembretes/LembretesScreen';
import { MaisScreen } from './src/modules/mais/MaisScreen';
import { moduleById } from './src/modules/registry';
import { ResumoScreen } from './src/modules/resumo/ResumoScreen';

function Onboarding() {
  const setOnboarded = useRitmo((s) => s.setOnboarded);
  const showToast = useNav((s) => s.showToast);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const enterWithGoogle = async () => {
    if (!isBackendConfigured) {
      setOnboarded(true);
      showToast('Modo local: dados neste aparelho. Configure o Supabase para sincronizar a dois.');
      return;
    }
    setBusy(true);
    const res = await signInWithGoogle();
    setBusy(false);
    showToast(res.message);
    if (res.ok) setOnboarded(true);
  };
  const enterWithCode = async () => {
    if (code.trim().length < 4) { showToast('Digite o código que a outra pessoa gerou.'); return; }
    if (!isBackendConfigured) {
      setOnboarded(true);
      showToast('Modo local: convite real entra com o backend configurado.');
      return;
    }
    setBusy(true);
    const res = await acceptInvite(code);
    setBusy(false);
    showToast(res.message);
    if (res.ok) setOnboarded(true);
  };
  return (
    <View style={{ flex: 1, padding: 24, justifyContent: 'center', maxWidth: 560, width: '100%', alignSelf: 'center' }}>
      <Animated.View entering={FadeInDown.duration(600).springify().damping(16)} style={{ alignItems: 'center', gap: 14 }}>
        <DayRing progress={0.75} size={104} />
        <Text style={{ fontSize: 40, fontWeight: '800', letterSpacing: -1.2, color: theme.text }}>Ritmo</Text>
        <Text style={{ fontSize: 17, color: theme.graphiteSoft, textAlign: 'center', lineHeight: 24, paddingHorizontal: 12 }}>
          A rotina de vocês, no mesmo ritmo.
        </Text>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(140).duration(600).springify().damping(16)} style={{ marginTop: 30 }}>
        <Card>
          {[
            { icon: CalendarCheck2, title: 'Hoje de vocês dois', sub: 'Tarefas, compromissos e vencimentos em uma tela' },
            { icon: ShoppingBasket, title: 'Lista viva no mercado', sub: 'Um marca, o outro vê na hora — sem duplicar' },
            { icon: TicketPercent, title: 'Nota fiscal vira despesa', sub: 'Foto da nota, conferência e preço real registrado' },
          ].map(({ icon: Icon, title, sub }) => (
            <View key={title} style={[styles.row, { paddingVertical: 10 }]}>
              <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: theme.surfaceSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Icon size={20} color={theme.graphiteSoft} strokeWidth={1.9} />
              </View>
              <View style={styles.grow}>
                <Text style={styles.title}>{title}</Text>
                <Text style={styles.sub}>{sub}</Text>
              </View>
            </View>
          ))}
        </Card>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(260).duration(600).springify().damping(16)}>
        <PrimaryButton
          label={busy ? 'Entrando…' : 'Continuar com Google'}
          onPress={() => void enterWithGoogle()}
        />
        <View style={[styles.row, { marginTop: 14, gap: 10 }]}>
          <TextInput
            value={code} onChangeText={setCode} placeholder="Código de convite"
            placeholderTextColor={theme.faint} autoCapitalize="characters"
            style={[styles.input, { flex: 1, textAlign: 'center', letterSpacing: 2, fontWeight: '700' }]}
          />
          <Press onPress={() => void enterWithCode()}>
            <View style={{ backgroundColor: theme.surfaceSoft, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 15 }}>
              <Text style={{ fontWeight: '700', color: theme.graphite }}>Entrar</Text>
            </View>
          </Press>
        </View>
        <Text style={[styles.sub, { textAlign: 'center', marginTop: 14 }]}>
          {isBackendConfigured ? 'Login Google e convite reais, sincronia a dois por polling a cada 15 segundos.' : 'Modo local (sem backend configurado): dados neste aparelho. Veja o README para ligar o Supabase.'}
        </Text>
      </Animated.View>
    </View>
  );
}

const tabs: { id: TabId | 'add'; label: string; icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }> }[] = [
  { id: 'hoje', label: 'Hoje', icon: House },
  { id: 'lembretes', label: 'Lembretes', icon: Bell },
  { id: 'add', label: '', icon: Plus },
  { id: 'compras', label: 'Compras', icon: ShoppingBasket },
  { id: 'mais', label: 'Mais', icon: Ellipsis },
];

function TabBar() {
  const { tab, setTab, setQuickAdd } = useNav();
  const insets = useSafeAreaInsets();
  const width = Math.min(Dimensions.get('window').width - 32, 520);
  const slot = (width - 16) / tabs.length;
  const activeIndex = tabs.findIndex((t) => t.id === tab);
  const x = useSharedValue(activeIndex * slot);
  useEffect(() => {
    x.value = withSpring(activeIndex * slot, SPRING_SNAPPY);
  }, [activeIndex, slot, x]);
  const indicator = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View style={{
      // Web: fixed to the viewport (absolute anchors to the tall page and
      // floats mid-screen — bug 27/12). Native: absolute in the shell.
      position: Platform.OS === 'web' ? ('fixed' as 'absolute') : 'absolute',
      left: 0, right: 0, bottom: Math.max(insets.bottom, 14),
      alignItems: 'center', zIndex: 40,
    }}>
      <View style={{
        width, borderRadius: 999, overflow: 'hidden',
        shadowColor: '#282622', shadowOpacity: 0.16, shadowRadius: 24, shadowOffset: { width: 0, height: 10 },
        elevation: 8,
      }}>
        {Platform.OS === 'web' ? (
          <View style={{ ...StyleSheetGlass, backgroundColor: 'rgba(255,255,255,0.88)' }} />
        ) : (
          <BlurView intensity={55} tint="light" style={StyleSheetGlass} />
        )}
        <View style={{ flexDirection: 'row', padding: 8 }}>
          <Animated.View style={[{
            position: 'absolute', top: 8, left: 8, width: slot, height: 52, borderRadius: 999,
            backgroundColor: 'rgba(58,58,60,0.08)',
          }, indicator]} />
          {tabs.map((t) => {
            const Icon = t.icon;
            if (t.id === 'add') {
              return (
                <View key="add" style={{ width: slot, alignItems: 'center', justifyContent: 'center' }}>
                  <Press onPress={() => setQuickAdd(true)} accessibilityLabel="Adicionar rápido">
                    <View style={{
                      width: 50, height: 50, borderRadius: 25, backgroundColor: theme.graphite,
                      alignItems: 'center', justifyContent: 'center',
                      shadowColor: '#3A3A3C', shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 6 },
                    }}>
                      <Plus size={26} color="#fff" strokeWidth={2.2} />
                    </View>
                  </Press>
                </View>
              );
            }
            const active = tab === t.id;
            return (
              <Press key={t.id} onPress={() => setTab(t.id as TabId)} containerStyle={{ width: slot }} accessibilityLabel={t.label}>
                <View style={{ height: 52, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                  <Icon size={22} color={active ? theme.text : theme.muted} strokeWidth={active ? 2.3 : 1.9} />
                  <Text style={{ fontSize: 10.5, fontWeight: '700', color: active ? theme.text : theme.muted }}>{t.label}</Text>
                </View>
              </Press>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const StyleSheetGlass = {
  position: 'absolute' as const, top: 0, left: 0, right: 0, bottom: 0,
};

function QuickAddSheet() {
  const open = useNav((s) => s.quickAddOpen);
  const setQuickAdd = useNav((s) => s.setQuickAdd);
  const setTab = useNav((s) => s.setTab);
  const showToast = useNav((s) => s.showToast);
  const { addReminder, addItem } = useRitmo();
  const [mode, setMode] = useState<'tarefa' | 'item'>('tarefa');
  const [text, setText] = useState('');

  const submit = () => {
    if (!text.trim()) return;
    if (mode === 'tarefa') {
      addReminder({ title: text.trim().replace(/^./, (c) => c.toUpperCase()) });
      setTab('lembretes');
      showToast('Tarefa criada para hoje.');
    } else {
      addItem({ name: text.trim().replace(/^./, (c) => c.toUpperCase()), listId: 'mercado', category: 'Mercearia' });
      setTab('compras');
      showToast('Item entrou na lista do mercado.');
    }
    setText('');
    setQuickAdd(false);
  };

  return (
    <Sheet visible={open} onClose={() => setQuickAdd(false)}>
      <Text style={{ fontSize: 20, fontWeight: '800', color: theme.text, letterSpacing: -0.4 }}>Adicionar rápido</Text>
      <View style={{ flexDirection: 'row', backgroundColor: theme.surfaceSoft, borderRadius: 999, padding: 4, marginTop: 14 }}>
        {(['tarefa', 'item'] as const).map((m) => (
          <Press key={m} onPress={() => setMode(m)} containerStyle={{ flex: 1 }}>
            <View style={{ borderRadius: 999, paddingVertical: 10, alignItems: 'center', backgroundColor: mode === m ? theme.graphite : 'transparent' }}>
              <Text style={{ fontWeight: '700', fontSize: 14, color: mode === m ? '#fff' : theme.graphiteSoft }}>
                {m === 'tarefa' ? 'Tarefa' : 'Item de compra'}
              </Text>
            </View>
          </Press>
        ))}
      </View>
      <TextInput
        autoFocus value={text} onChangeText={setText}
        placeholder={mode === 'tarefa' ? 'O que precisa ser feito?' : 'O que falta comprar?'}
        placeholderTextColor={theme.faint}
        style={[styles.input, { marginTop: 14 }]}
        returnKeyType="done" onSubmitEditing={submit}
      />
      <PrimaryButton label={mode === 'tarefa' ? 'Criar tarefa' : 'Adicionar à lista'} onPress={submit} />
    </Sheet>
  );
}

function Toast() {
  const toast = useNav((s) => s.toast);
  if (!toast) return null;
  return (
    <Animated.View
      entering={FadeInDown.duration(320).springify().damping(18)}
      style={{
        position: 'absolute', top: 56, left: 20, right: 20, zIndex: 80, alignItems: 'center',
      }}
      pointerEvents="none"
    >
      <View style={{
        backgroundColor: theme.graphite, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12,
        shadowColor: '#282622', shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: 8 },
      }}>
        <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13.5, textAlign: 'center' }}>{toast}</Text>
      </View>
    </Animated.View>
  );
}

function Shell() {
  const onboarded = useRitmo((s) => s.onboarded);
  useEffect(() => { void initBackend(); }, []);
  const { tab, route } = useNav();
  const insets = useSafeAreaInsets();

  let content: React.ReactNode;
  if (!onboarded) {
    content = <Onboarding />;
  } else if (route.name === 'calendario') content = <CalendarioScreen />;
  else if (route.name === 'mercado') content = <MercadoScreen listId={route.listId} />;
  else if (route.name === 'nota') content = <NotaScreen receiptId={route.receiptId} />;
  else if (route.name === 'busca') content = <BuscaScreen />;
  else if (route.name === 'resumo') content = <ResumoScreen />;
  else if (route.name === 'modulo') {
    const mod = moduleById(route.moduleId);
    content = mod ? <mod.Screen /> : <HojeScreen />;
  } else if (tab === 'hoje') content = <HojeScreen />;
  else if (tab === 'lembretes') content = <LembretesScreen />;
  else if (tab === 'compras') content = <ComprasScreen />;
  else content = <MaisScreen />;

  const showTabs = onboarded && route.name === 'tabs';
  return (
    <View style={{
      flex: 1, backgroundColor: theme.bg,
      // Web: lock shell to viewport height so inner ScrollViews scroll,
      // not the page (page scroll dragged the tab bar mid-screen).
      ...(Platform.OS === 'web' ? { height: '100dvh' as unknown as number, overflow: 'hidden' as const } : {}),
    }}>
      <LivingBackground />
      <View style={{ flex: 1, minHeight: 0, paddingTop: insets.top, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
        <Animated.View key={route.name + tab + String(onboarded)} entering={FadeIn.duration(260)} style={{ flex: 1, minHeight: 0 }}>
          {content}
        </Animated.View>
      </View>
      {showTabs ? <TabBar /> : null}
      <ReminderDetailSheet />
      <ItemDetailSheet />
      <QuickAddSheet />
      <Toast />
    </View>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <Shell />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
