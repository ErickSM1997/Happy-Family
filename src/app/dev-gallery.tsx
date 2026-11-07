/* Galeria do design system — só em desenvolvimento (em produção, volta para o início). */
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect } from 'expo-router';
import { Copy, Heart, Mail, Settings, Share2, X } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { View } from 'react-native';

import {
  Avatar,
  Button,
  CodeField,
  Confetti,
  CouplePair,
  DateOfStartPicker,
  EmptyState,
  ErrorState,
  GlassCard,
  IconButton,
  IllustrationCelebrate,
  IllustrationHome,
  IllustrationInvite,
  IllustrationPlan,
  IllustrationPrivacy,
  IllustrationRitual,
  ListRow,
  OfflineBanner,
  Screen,
  Segmented,
  Skeleton,
  Text,
  TextField,
  useTheme,
  useToast,
} from '@/design';

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { space } = useTheme();
  return (
    <View style={{ gap: space.md, marginBottom: space.xxxl }}>
      <Text variant="title2">{title}</Text>
      {children}
    </View>
  );
}

export default function DevGallery() {
  const { colors, space, type } = useTheme();
  const toast = useToast();
  const [code, setCode] = useState('1234');
  const [tab, setTab] = useState<'tasks' | 'lists'>('tasks');
  const [date, setDate] = useState<string | null>('2021-03-14');
  const [burst, setBurst] = useState(0);
  const [name, setName] = useState('');

  if (!__DEV__) return <Redirect href="/" />;

  return (
    <View style={{ flex: 1 }}>
      <Screen banner={<OfflineBanner visible message="Sem internet. Tudo fica salvo e sincroniza quando a conexão voltar." />}>
        <Section title="Tipografia">
          <Text variant="hero">1.698</Text>
          <Text variant="display">Dias juntos</Text>
          <Text variant="title1">Bom dia, Ana</Text>
          <Text variant="title3">O que tem para hoje</Text>
          <Text variant="headline">Pagar a conta de luz</Text>
          <Text variant="body">Texto de leitura em 17 pt, com entrelinha confortável para ler sem esforço.</Text>
          <Text variant="subhead" tone="muted">Detalhe secundário em tom mais suave.</Text>
          <Text variant="footnote" tone="accent">Link ou ação em texto</Text>
        </Section>

        <Section title="Cores do casal">
          <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
            {[colors.person1, colors.person2, colors.accent].map((c) => (
              <View key={c} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c }} />
            ))}
            <LinearGradient
              colors={[colors.person1, colors.person2]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={{ flex: 1, height: 44, borderRadius: 22 }}
            />
          </View>
          <View style={{ flexDirection: 'row', gap: space.lg }}>
            <Text tone="person1">Meu</Text>
            <Text tone="person2">Do Bruno</Text>
            <Text tone="accent">Nosso</Text>
          </View>
        </Section>

        <Section title="Cartão de vidro">
          <GlassCard>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
              <CouplePair me={{ name: 'Ana', slot: 1 }} partner={{ name: 'Bruno', slot: 2 }} />
              <View style={{ flex: 1 }}>
                <Text variant="title1">1.698</Text>
                <Text variant="subhead" tone="muted">dias juntos</Text>
              </View>
            </View>
          </GlassCard>
          <GlassCard onPress={() => toast.show({ message: 'Cartão tocado' })} accessibilityLabel="Cartão tocável">
            <Text variant="headline">Cartão tocável</Text>
            <Text variant="subhead" tone="muted">Com reflexo no topo e borda clara de 1 px.</Text>
          </GlassCard>
        </Section>

        <Section title="Botões">
          <Button label="Começar" onPress={() => toast.show({ message: 'Vamos lá!' })} />
          <Button label="Tenho um código de convite" variant="secondary" icon={Mail} onPress={() => undefined} />
          <Button label="Convidar depois" variant="ghost" onPress={() => undefined} />
          <Button label="Enviando…" loading onPress={() => undefined} />
          <Button label="Indisponível" disabled onPress={() => undefined} />
          <Button
            label="Excluir"
            variant="danger"
            onPress={() => toast.show({ message: 'Excluído', actionLabel: 'Desfazer', onAction: () => undefined })}
          />
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <IconButton icon={X} accessibilityLabel="Fechar" onPress={() => undefined} />
            <IconButton icon={Share2} accessibilityLabel="Compartilhar" onPress={() => undefined} />
            <IconButton icon={Copy} accessibilityLabel="Copiar" onPress={() => undefined} variant="plain" />
            <IconButton icon={Heart} accessibilityLabel="Curtir" onPress={() => setBurst((b) => b + 1)} variant="accent" />
          </View>
        </Section>

        <Section title="Campos">
          <TextField label="Seu nome" value={name} onChangeText={setName} placeholder="Como seu par te chama?" maxLength={40} />
          <TextField label="E-mail" value="ana@exemplo" onChangeText={() => undefined} error="Confira o e-mail: falta o final, como .com" />
          <CodeField value={code} onChange={setCode} accessibilityLabel="Código de 6 dígitos" />
          <CodeField value="12" onChange={() => undefined} accessibilityLabel="Código com erro" error />
        </Section>

        <Section title="Pessoas">
          <View style={{ flexDirection: 'row', gap: space.lg, alignItems: 'center' }}>
            <Avatar name="Ana" slot={1} size={32} />
            <Avatar name="Ana" slot={1} size={48} />
            <Avatar name="Bruno" slot={2} size={72} />
            <Avatar name="Bruno" slot={2} size={96} />
          </View>
          <CouplePair me={{ name: 'Ana', slot: 1 }} partner={null} onInvitePress={() => undefined} inviteLabel="Convidar seu par" />
        </Section>

        <Section title="Navegação e listas">
          <Segmented
            options={[
              { value: 'tasks', label: 'Tarefas' },
              { value: 'lists', label: 'Listas' },
            ]}
            value={tab}
            onChange={setTab}
          />
          <GlassCard padding={space.lg}>
            <ListRow icon={Settings} title="Perfil e ajustes" subtitle="Nome, foto e como você entra" onPress={() => undefined} />
            <ListRow title="Idioma" value="Português (Brasil)" onPress={() => undefined} />
            <ListRow title="Sair" tone="danger" onPress={() => undefined} />
          </GlassCard>
        </Section>

        <Section title="Carregando">
          <GlassCard>
            <View style={{ gap: space.md }}>
              <Skeleton width="60%" height={type.title2.lineHeight} />
              <Skeleton height={16} />
              <Skeleton width="80%" height={16} />
            </View>
          </GlassCard>
        </Section>

        <Section title="Vazio e erro">
          <GlassCard>
            <EmptyState
              illustration={<IllustrationPlan size={160} />}
              title="Nada para hoje"
              message="Que tal anotar a primeira tarefa da casa?"
              actionLabel="Criar tarefa"
              onAction={() => undefined}
            />
          </GlassCard>
          <GlassCard>
            <ErrorState
              title="Não conseguimos carregar"
              message="A conexão caiu no meio do caminho. Seus dados estão salvos."
              retryLabel="Tentar de novo"
              onRetry={() => undefined}
            />
          </GlassCard>
        </Section>

        <Section title="Ilustrações">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md, justifyContent: 'center' }}>
            <IllustrationHome size={150} />
            <IllustrationPlan size={150} />
            <IllustrationRitual size={150} />
            <IllustrationPrivacy size={150} />
            <IllustrationInvite size={150} />
            <IllustrationCelebrate size={150} />
          </View>
        </Section>

        <Section title="Data de início">
          <DateOfStartPicker
            value={date}
            onChange={setDate}
            today="2026-11-07"
            locale="pt-BR"
            labels={{
              chooseYear: 'Em que ano começou?',
              chooseMonth: 'E o mês?',
              chooseDay: 'E o dia?',
              year: 'Ano',
              month: 'Mês',
              day: 'Dia',
              decade: (start) => `Anos ${start}`,
            }}
          />
        </Section>
      </Screen>
      <Confetti burst={burst} />
    </View>
  );
}
