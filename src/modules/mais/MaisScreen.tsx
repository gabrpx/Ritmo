import { ChevronRight, CloudUpload, Wifi, WifiOff } from 'lucide-react-native';
import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import {
  AvatarPair, Card, EmptyState, Pill, Press, SectionLabel, Toggle, styles,
} from '../../core/components';
import { theme } from '../../core/theme';
import { useNav, useRitmo } from '../../data/store';
import { modules } from '../registry';
import { acceptInvite, createInvite, signInWithGoogle, signOutBackend } from '../../backend/auth';
import { isBackendConfigured } from '../../backend/supabase';
import { syncNow } from '../../backend/sync';
import { TextInput } from 'react-native';

export function MaisScreen() {
  const { modulesEnabled, toggleModule, online, setOnline, pendingSync, setOnboarded, backendUser, householdId, syncStatus, lastSyncedAt } = useRitmo();
  const [inviteCode, setInviteCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const { go, showToast } = useNav();
  const [showErrorDemo, setShowErrorDemo] = useState(false);

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 130, gap: 12 }} showsVerticalScrollIndicator={false}>
      <Text style={styles.h1}>Mais</Text>

      <Card>
        <View style={styles.row}>
          <AvatarPair size={46} />
          <View style={styles.grow}>
            <Text style={{ fontSize: 17, fontWeight: '800', color: theme.text }}>Gabriel & Ana</Text>
            <Text style={styles.sub}>Casa compartilhada · 2 pessoas</Text>
          </View>
          <Pill label="Dono" />
        </View>
        <View style={[styles.row, { marginTop: 14 }]}>
          {online ? <Wifi size={17} color={theme.green} /> : <WifiOff size={17} color={theme.amber} />}
          <Text style={[styles.title, styles.grow]}>
            {online ? 'Sincronizado agora' : `Offline${pendingSync ? ` · ${pendingSync} alterações aguardando` : ''}`}
          </Text>
          <Toggle value={online} label="Simular conexão" onChange={(v) => { setOnline(v); showToast(v ? 'De volta online. Tudo sincronizado.' : 'Modo offline: tudo salvo no aparelho.'); }} />
        </View>
        <Text style={[styles.sub, { marginTop: 6 }]}>
          Desligue para testar o offline de verdade: crie tarefas e itens, depois religue.
        </Text>
      </Card>

      <Card>
        <SectionLabel>Conta e sincronia</SectionLabel>
        <Text style={[styles.title, { marginTop: 2 }]}>
          {backendUser ? (backendUser.email ?? 'Conta Google') : isBackendConfigured ? 'Backend configurado, sem login' : 'Modo local (sem backend)'}
        </Text>
        <Text style={styles.sub}>
          {householdId
            ? `Casa conectada · polling a cada 15s · ${syncStatus === 'syncing' ? 'sincronizando…' : syncStatus === 'error' ? 'erro, tentará de novo' : 'em dia'}${lastSyncedAt ? ` · último pull ${new Date(lastSyncedAt).toLocaleTimeString('pt-BR')}` : ''}${pendingSync ? ` · ${pendingSync} na fila` : ''}`
            : isBackendConfigured
              ? 'Entre com Google para criar/entrar na casa e sincronizar a dois.'
              : 'Preencha EXPO_PUBLIC_SUPABASE_URL/ANON_KEY no .env (passos no README) para ligar login e sincronia.'}
        </Text>
        {!backendUser && isBackendConfigured ? (
          <Press onPress={() => void signInWithGoogle().then((r) => showToast(r.message))}>
            <View style={{ backgroundColor: theme.graphite, borderRadius: 999, paddingVertical: 13, alignItems: 'center', marginTop: 12 }}>
              <Text style={{ color: '#fff', fontWeight: '700' }}>Continuar com Google</Text>
            </View>
          </Press>
        ) : null}
        {householdId ? (
          <>
            <View style={[styles.row, { marginTop: 12, gap: 10 }]}>
              <Press containerStyle={styles.grow} onPress={() => void syncNow().then((ok) => showToast(ok ? 'Sincronizado agora.' : 'Nada para sincronizar ou sem conexão.'))}>
                <View style={{ backgroundColor: theme.graphite, borderRadius: 999, paddingVertical: 13, alignItems: 'center' }}>
                  <Text style={{ color: '#fff', fontWeight: '700' }}>Sincronizar agora</Text>
                </View>
              </Press>
              <Press containerStyle={styles.grow} onPress={() => void createInvite().then((r) => { if (r.code) setInviteCode(r.code); showToast(r.message); })}>
                <View style={{ backgroundColor: theme.surfaceSoft, borderRadius: 999, paddingVertical: 13, alignItems: 'center' }}>
                  <Text style={{ color: theme.graphite, fontWeight: '700' }}>Gerar convite</Text>
                </View>
              </Press>
            </View>
            {inviteCode ? (
              <Text style={{ textAlign: 'center', marginTop: 10, fontSize: 22, fontWeight: '800', letterSpacing: 3, color: theme.text }}>{inviteCode}</Text>
            ) : null}
            <Text style={[styles.sub, { textAlign: 'center', marginTop: 4 }]}>Código de uso único, válido por 72h. A outra pessoa entra com Google e aceita o convite.</Text>
          </>
        ) : null}
        {isBackendConfigured && !householdId ? (
          <View style={[styles.row, { marginTop: 12, gap: 10 }]}>
            <TextInput value={joinCode} onChangeText={setJoinCode} placeholder="Código de convite" placeholderTextColor={theme.faint}
              autoCapitalize="characters" style={[styles.input, { flex: 1, textAlign: 'center', letterSpacing: 2, fontWeight: '700' }]} />
            <Press onPress={() => void acceptInvite(joinCode).then((r) => showToast(r.message))}>
              <View style={{ backgroundColor: theme.surfaceSoft, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 15 }}>
                <Text style={{ fontWeight: '700', color: theme.graphite }}>Aceitar</Text>
              </View>
            </Press>
          </View>
        ) : null}
        {backendUser ? (
          <Press onPress={() => void signOutBackend().then(() => showToast('Saiu da conta. Dados locais continuam no aparelho.'))}>
            <Text style={{ textAlign: 'center', marginTop: 12, fontWeight: '700', color: theme.muted }}>Sair da conta Google</Text>
          </Press>
        ) : null}
      </Card>

      <Card>
        <SectionLabel>Módulos do Ritmo</SectionLabel>
        <Text style={[styles.sub, { marginBottom: 8 }]}>
          Monte o app do seu jeito: cada setor é um módulo que liga e desliga sem quebrar o resto.
        </Text>
        {modules.map((mod) => {
          const enabled = mod.core || !!modulesEnabled[mod.id];
          const Icon = mod.icon;
          return (
            <View key={mod.id} style={[styles.row, { paddingVertical: 10 }]}>
              <View style={{
                width: 42, height: 42, borderRadius: 14,
                backgroundColor: enabled ? theme.surfaceSoft : '#F3F1EC',
                alignItems: 'center', justifyContent: 'center', opacity: enabled ? 1 : 0.55,
              }}>
                <Icon size={20} color={theme.graphiteSoft} strokeWidth={1.9} />
              </View>
              <Press
                containerStyle={styles.grow}
                onPress={() => enabled && !mod.tab
                  ? go({ name: 'modulo', moduleId: mod.id })
                  : showToast(mod.core ? `${mod.title} é módulo principal, sempre ativo.` : `Ative ${mod.title} para abrir.`)}
              >
                <View>
                  <Text style={[styles.title, !enabled && { color: theme.faint }]}>{mod.title}</Text>
                  <Text style={styles.sub}>{mod.description}</Text>
                </View>
              </Press>
              {mod.core ? <Pill label="Principal" /> : (
                <>
                  {enabled ? <ChevronRight size={18} color={theme.warmGray} /> : null}
                  <Toggle value={enabled} label={`Ativar módulo ${mod.title}`} onChange={() => { toggleModule(mod.id); showToast(enabled ? `${mod.title} desligado.` : `${mod.title} ligado. Toque para abrir.`); }} />
                </>
              )}
            </View>
          );
        })}
      </Card>

      <Card>
        <SectionLabel>Atalhos</SectionLabel>
        {[
          ['Busca global', () => go({ name: 'busca' })],
          ['Calendário do mês', () => go({ name: 'calendario' })],
          ['Resumo da semana', () => go({ name: 'resumo' })],
        ].map(([label, action]) => (
          <Press key={label as string} onPress={action as () => void}>
            <View style={[styles.row, { paddingVertical: 11 }]}>
              <Text style={[styles.title, styles.grow]}>{label as string}</Text>
              <ChevronRight size={18} color={theme.warmGray} />
            </View>
          </Press>
        ))}
      </Card>

      {showErrorDemo ? (
        <Card>
          <EmptyState
            kind="error"
            title="Algo não carregou"
            subtitle="Estado de erro desenhado: mensagem clara e saída, sem beco sem saída."
            actionLabel="Tentar de novo"
            onAction={() => { setShowErrorDemo(false); showToast('Recuperado.'); }}
          />
        </Card>
      ) : (
        <Press onPress={() => setShowErrorDemo(true)}>
          <Card>
            <View style={styles.row}>
              <CloudUpload size={19} color={theme.graphiteSoft} />
              <Text style={[styles.title, styles.grow]}>Ver estado de erro (demonstração)</Text>
              <ChevronRight size={18} color={theme.warmGray} />
            </View>
          </Card>
        </Press>
      )}

      <Press onPress={() => setOnboarded(false)}>
        <Card>
          <Text style={[styles.title, { textAlign: 'center' }]}>Sair e ver a tela de entrada</Text>
          <Text style={[styles.sub, { textAlign: 'center' }]}>{householdId ? 'Ritmo · sincronia a dois por polling' : 'Ritmo · modo local neste aparelho'}</Text>
        </Card>
      </Press>
    </ScrollView>
  );
}
