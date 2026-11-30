import { usePowerSync } from "@powersync/react";
import { router } from "expo-router";
import { ChevronRight, Plus, UserPlus } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import {
  Button,
  Confetti,
  EmptyState,
  GlassCard,
  IllustrationPlan,
  ScreenHeader,
  Segmented,
  Skeleton,
  Text,
  useTheme,
  useToast,
} from "@/design";
import { useToday } from "@/features/home/useToday";
import {
  deck,
  filterIdeas,
  ideaContent,
  type IdeaFilters as Filters,
} from "@/features/ideas/catalog";
import { IdeaTags } from "@/features/ideas/components/IdeaCard";
import { IdeaFilters } from "@/features/ideas/components/IdeaFilters";
import { PlanRow } from "@/features/ideas/components/PlanRow";
import { SwipeDeck } from "@/features/ideas/components/SwipeDeck";
import { swipeIdea } from "@/features/ideas/ideas-repo";
import {
  type PlanWithEvent,
  useCoupleIdeas,
  useIdeaCards,
  useMySwipes,
  usePlans,
} from "@/features/ideas/useIdeas";
import { AppScreen } from "@/features/shell/AppScreen";
import { useMe } from "@/features/shell/useMe";
import type { CivilDate } from "@/lib/dates/civil";

type Tab = "swipe" | "catalog" | "plans";

function groupPlans(plans: PlanWithEvent[], today: CivilDate) {
  return {
    matched: plans.filter((p) => !p.done_at && !p.start_date),
    scheduled: plans.filter(
      (p) => !p.done_at && p.start_date && p.start_date >= today,
    ),
    review: plans.filter(
      (p) => !p.done_at && p.start_date && p.start_date < today,
    ),
    done: plans.filter((p) => p.done_at),
  };
}

const PLAN_GROUPS = ["matched", "scheduled", "review", "done"] as const;
export default function Ideas() {
  const { t, i18n } = useTranslation();
  const { colors, space } = useTheme();
  const db = usePowerSync();
  const toast = useToast();
  const { data: me } = useMe();
  const [tab, setTab] = useState<Tab>(me?.partner ? "swipe" : "catalog");
  const [filters, setFilters] = useState<Filters>({});
  const cards = useIdeaCards();
  const swipes = useMySwipes();
  const ours = useCoupleIdeas();
  const plans = usePlans();
  const today = useToday(me?.couple?.timezone ?? "America/Sao_Paulo");
  const [burst, setBurst] = useState(0);
  const knownMatches = useRef<Set<string> | null>(null);

  // Match novo enquanto a tela está aberta: confete e aviso.
  useEffect(() => {
    if (plans.isLoading) return;
    const matched = plans.data.filter((p) => p.matched_at);
    if (knownMatches.current === null) {
      knownMatches.current = new Set(matched.map((p) => p.id));
      return;
    }
    const fresh = matched.filter((p) => !knownMatches.current?.has(p.id));
    if (fresh.length === 0) return;
    for (const p of fresh) knownMatches.current.add(p.id);
    const id = setTimeout(() => {
      setBurst((b) => b + 1);
      toast.show({
        message: t("ideas:swipe.match", { title: fresh[0]?.title ?? "" }),
      });
    }, 150);
    return () => clearTimeout(id);
  }, [plans.data, plans.isLoading, t, toast]);

  const header = (
    <ScreenHeader
      onBack={() => router.back()}
      backLabel={t("common:actions.back")}
      title={t("ideas:title")}
    />
  );
  if (!me?.couple) {
    return (
      <AppScreen header={header}>
        <Skeleton height={240} />
      </AppScreen>
    );
  }
  const coupleId = me.couple.id;
  const filtered = filterIdeas(cards.data, filters);
  const groups = groupPlans(plans.data, today);
  const likedIds = new Set(
    swipes.data.filter((s) => s.liked).map((s) => String(s.idea_id)),
  );
  const passedIds = new Set(
    swipes.data.filter((s) => !s.liked).map((s) => String(s.idea_id)),
  );

  return (
    <AppScreen header={header} testID="ideas-screen">
      <View style={{ gap: space.xl }}>
        <Segmented<Tab>
          options={[
            { value: "swipe", label: t("ideas:tabs.swipe") },
            { value: "catalog", label: t("ideas:tabs.catalog") },
            { value: "plans", label: t("ideas:tabs.plans") },
          ]}
          value={tab}
          onChange={setTab}
          accessibilityLabel={t("ideas:title")}
        />

        {tab === "swipe" ? (
          !me.partner ? (
            <EmptyState
              illustration={<IllustrationPlan size={150} />}
              title={t("ideas:solo.title")}
              message={t("ideas:solo.body")}
              actionLabel={t("ideas:solo.cta")}
              onAction={() => router.push("/invite")}
            />
          ) : cards.isLoading || swipes.isLoading ? (
            <Skeleton height={320} />
          ) : (
            <View style={{ gap: space.lg }}>
              <Text tone="muted">{t("ideas:swipe.hint")}</Text>
              {deck(filtered, swipes.data).length ? (
                <SwipeDeck
                  cards={deck(filtered, swipes.data)}
                  onSwipe={(card, liked) =>
                    swipeIdea(db, {
                      coupleId,
                      userId: me.userId,
                      ideaId: Number(card.id),
                      liked,
                    })
                  }
                />
              ) : (
                <EmptyState
                  illustration={<IllustrationPlan size={150} />}
                  title={t("ideas:swipe.empty.title")}
                  message={t("ideas:swipe.empty.body")}
                />
              )}
              <IdeaFilters value={filters} onChange={setFilters} />
            </View>
          )
        ) : null}

        {tab === "catalog" ? (
          <View style={{ gap: space.lg }}>
            <IdeaFilters value={filters} onChange={setFilters} />
            <Button
              variant="secondary"
              icon={Plus}
              label={t("ideas:catalog.newIdea")}
              onPress={() => router.push("/idea/new")}
              testID="idea-new"
            />
            {ours.data.length ? (
              <View style={{ gap: space.sm }}>
                <Text variant="footnote" tone="muted">
                  {t("ideas:catalog.ours")}
                </Text>
                <GlassCard>
                  <View>
                    {ours.data.map((idea) => (
                      <Pressable
                        key={idea.id}
                        disabled={!me.partner}
                        onPress={() =>
                          router.push({
                            pathname: "/plan/schedule",
                            params: {
                              coupleIdeaId: idea.id,
                              title: idea.title ?? "",
                            },
                          })
                        }
                        accessibilityRole="button"
                        accessibilityLabel={`${idea.title}. ${idea.place ? t(`ideas:place.${idea.place}`) : ""}`}
                        style={{
                          minHeight: 56,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: space.md,
                          paddingVertical: space.sm,
                        }}
                      >
                        <View style={{ flex: 1, gap: space.xxs }}>
                          <Text variant="headline">{idea.title}</Text>
                          <Text variant="footnote" tone="muted">
                            {[
                              idea.place
                                ? t(`ideas:place.${idea.place}`)
                                : null,
                              idea.note,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </Text>
                        </View>
                        {me.partner ? (
                          <ChevronRight
                            size={18}
                            color={colors.textMuted}
                            aria-hidden
                          />
                        ) : null}
                      </Pressable>
                    ))}
                  </View>
                </GlassCard>
              </View>
            ) : null}
            <Text variant="footnote" tone="muted">
              {t("ideas:catalog.all")}
            </Text>
            {filtered.length === 0 ? (
              <Text tone="muted">{t("ideas:catalog.empty")}</Text>
            ) : null}
            {filtered.map((card) => {
              const content = ideaContent(card, i18n.language);
              const status = likedIds.has(card.id)
                ? t("ideas:catalog.liked")
                : passedIds.has(card.id)
                  ? t("ideas:catalog.passed")
                  : null;
              return (
                <GlassCard
                  key={card.id}
                  onPress={() =>
                    router.push({
                      pathname: "/idea/[id]",
                      params: { id: card.id },
                    })
                  }
                  accessibilityLabel={`${content.title}. ${content.why}${status ? `. ${status}` : ""}`}
                  testID={`idea-${card.id}`}
                >
                  <View style={{ gap: space.sm }}>
                    <Text variant="headline">{content.title}</Text>
                    <Text tone="muted" numberOfLines={2}>
                      {content.why}
                    </Text>
                    <IdeaTags card={card} />
                    {status ? (
                      <Text variant="footnote" tone="accent">
                        {status}
                      </Text>
                    ) : null}
                  </View>
                </GlassCard>
              );
            })}
          </View>
        ) : null}

        {tab === "plans" ? (
          plans.data.length === 0 ? (
            <EmptyState
              illustration={<IllustrationPlan size={150} />}
              title={t("ideas:plans.empty.title")}
              message={t("ideas:plans.empty.body")}
            />
          ) : (
            PLAN_GROUPS.map((key) => [key, groups[key]] as const)
              .filter(([, list]) => list.length > 0)
              .map(([key, list]) => (
                <View key={key} style={{ gap: space.sm }}>
                  <Text variant="footnote" tone="muted">
                    {t(`ideas:plans.${key}`)}
                  </Text>
                  <GlassCard>
                    <View>
                      {list.map((plan) => (
                        <PlanRow key={plan.id} plan={plan} />
                      ))}
                    </View>
                  </GlassCard>
                </View>
              ))
          )
        ) : null}

        {!me.partner && tab !== "swipe" ? (
          <Button
            variant="ghost"
            icon={UserPlus}
            label={t("ideas:solo.cta")}
            onPress={() => router.push("/invite")}
          />
        ) : null}
      </View>
      <Confetti burst={burst} />
    </AppScreen>
  );
}
