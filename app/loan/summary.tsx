import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, ScrollView, Share, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Appbar, Button, Card, Chip, Divider, FAB, Snackbar, Text } from 'react-native-paper';

import BalanceChart from '@/components/BalanceChart';
import InfoRow from '@/components/InfoRow';
import { MonthRow, ScheduleHeader, YearRow } from '@/components/ScheduleTable';
import ScreenHeader from '@/components/ScreenHeader';
import { TEXTS } from '@/constants/texts';
import { useAppTheme } from '@/constants/theme';
import { useResponsive } from '@/hooks/useResponsive';
import {
  groupByYear,
  hasCosts,
  hasPrepayment,
  isFixedPayment,
  prepaymentSavings,
  simulateLoan,
  yearlyBalances,
  type Installment,
  type LoanInput,
  type LoanResult,
  type YearSummary,
} from '@/lib/amortization';
import { exportSimulationPdf } from '@/lib/exportPdf';
import { formatBRL, formatPercent } from '@/lib/format';
import { findSimulation, saveSimulation } from '@/lib/simulations';
import { LOAN_PARAM_KEYS, parseLoanParams, toLoanParams, type LoanParams } from '@/lib/validation';
import { styles } from '@/styles/summary.styles';

type SummaryParams = LoanParams & { origin?: string };

const systemLabel = (system: LoanInput['system']) =>
  system === 'price' ? TEXTS.AMORTIZATION_PRICE : TEXTS.AMORTIZATION_SAC;

type ScheduleItem =
  | { type: 'year'; key: string; summary: YearSummary; expanded: boolean }
  | { type: 'month'; key: string; item: Installment; last: boolean };

const keyExtractor = (item: ScheduleItem) => item.key;

/** Mostra o botão de voltar ao topo depois de rolar além dos cards de resumo. */
const SCROLL_TOP_THRESHOLD = 900;

export default function LoanSummaryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<SummaryParams>();
  // Chave estável com os parâmetros da simulação, para recalcular só quando eles mudam.
  const paramsKey = JSON.stringify(LOAN_PARAM_KEYS.map((key) => params[key] ?? ''));
  const input = useMemo(
    () => parseLoanParams(Object.fromEntries(LOAN_PARAM_KEYS.map((key) => [key, params[key]]))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [paramsKey],
  );
  const { origin } = params;

  if (!input) {
    return (
      <>
        <ScreenHeader title={TEXTS.LOAN_SUMMARY_TITLE} />
        <View style={styles.centered}>
          <Text variant="bodyLarge">{TEXTS.LOAN_SUMMARY_INVALID}</Text>
          <Button mode="contained" onPress={() => router.replace('/loan/form')}>
            {TEXTS.HOME_NEW_SIMULATION_TITLE}
          </Button>
        </View>
      </>
    );
  }

  return <LoanSummary input={input} cameFromForm={origin === 'form'} />;
}

type LoanSummaryProps = Readonly<{ input: LoanInput; cameFromForm: boolean }>;

function LoanSummary({ input, cameFromForm }: LoanSummaryProps) {
  const router = useRouter();
  const theme = useAppTheme();
  const { isWide } = useResponsive();
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState('');
  const [exporting, setExporting] = useState(false);

  const results = useMemo(
    () => ({
      sac: simulateLoan({ ...input, system: 'sac' }),
      price: simulateLoan({ ...input, system: 'price' }),
    }),
    [input],
  );
  const result = results[input.system];
  const balances = useMemo(() => yearlyBalances(result), [result]);
  const years = useMemo(() => groupByYear(result.schedule), [result]);

  const listRef = useRef<FlatList<ScheduleItem>>(null);
  const [expandedYears, setExpandedYears] = useState<ReadonlySet<number>>(new Set());
  const [showScrollTop, setShowScrollTop] = useState(false);
  const allExpanded = expandedYears.size === years.length;

  const scheduleItems = useMemo(
    () =>
      years.flatMap((summary): ScheduleItem[] => {
        const expanded = expandedYears.has(summary.year);
        const yearItem: ScheduleItem = { type: 'year', key: `y${summary.year}`, summary, expanded };
        if (!expanded) return [yearItem];
        return [
          yearItem,
          ...summary.installments.map((item, index): ScheduleItem => ({
            type: 'month',
            key: `m${item.month}`,
            item,
            last: index === summary.installments.length - 1,
          })),
        ];
      }),
    [years, expandedYears],
  );

  const toggleYear = useCallback((year: number) => {
    setExpandedYears((current) => {
      const next = new Set(current);
      if (next.has(year)) next.delete(year);
      else next.add(year);
      return next;
    });
  }, []);

  const toggleAll = () =>
    setExpandedYears(allExpanded ? new Set() : new Set(years.map((summary) => summary.year)));

  const renderItem = useCallback(
    ({ item }: { item: ScheduleItem }) =>
      item.type === 'year' ? (
        <YearRow summary={item.summary} expanded={item.expanded} onToggle={toggleYear} />
      ) : (
        <MonthRow item={item.item} last={item.last} />
      ),
    [toggleYear],
  );

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const shouldShow = event.nativeEvent.contentOffset.y > SCROLL_TOP_THRESHOLD;
    if (shouldShow !== showScrollTop) setShowScrollTop(shouldShow);
  };

  useEffect(() => {
    findSimulation(input)
      .then((existing) => setSaved(!!existing))
      .catch(() => setSaved(false));
  }, [input]);

  const handleSave = async () => {
    try {
      await saveSimulation(input);
      setMessage(saved ? TEXTS.ALERT_SIMULATION_ALREADY_SAVED : TEXTS.ALERT_SIMULATION_SAVED);
      setSaved(true);
    } catch {
      setMessage(TEXTS.ALERT_SIMULATION_ERROR);
    }
  };

  const handleShare = () => {
    const lines = [
      `${TEXTS.LOAN_SUMMARY_PROPERTY_VALUE}: ${formatBRL(input.propertyValue)}`,
      `${TEXTS.LOAN_SUMMARY_DOWN_PAYMENT}: ${formatBRL(input.downPayment)}`,
      `${TEXTS.LOAN_SUMMARY_LOAN_AMOUNT}: ${formatBRL(result.principal)}`,
      `${TEXTS.LOAN_SUMMARY_INTEREST_RATE}: ${formatPercent(input.annualRate)} a.a.`,
      `${TEXTS.LOAN_SUMMARY_LOAN_TERM}: ${TEXTS.LOAN_SUMMARY_TERM_VALUE(input.years, result.months)}`,
      `${TEXTS.LOAN_SUMMARY_AMORTIZATION_SYSTEM}: ${systemLabel(input.system)}`,
      `${TEXTS.LOAN_SUMMARY_FIRST_PAYMENT}: ${formatBRL(result.firstPayment)}`,
      `${TEXTS.LOAN_SUMMARY_TOTAL_INTEREST}: ${formatBRL(result.totalInterest)}`,
      ...(hasCosts(input.costs)
        ? [`${TEXTS.LOAN_SUMMARY_TOTAL_CHARGES}: ${formatBRL(result.totalCharges)}`]
        : []),
      ...(result.totalCorrection > 0
        ? [`${TEXTS.LOAN_SUMMARY_TOTAL_CORRECTION}: ${formatBRL(result.totalCorrection)}`]
        : []),
      ...(hasPrepayment(input.prepayment)
        ? [
            `${TEXTS.LOAN_SUMMARY_EXTRA_TOTAL}: ${formatBRL(result.totalExtra)}`,
            `${TEXTS.LOAN_SUMMARY_EXTRA_PAYOFF}: ${TEXTS.DURATION(result.schedule.length)}`,
          ]
        : []),
      `${TEXTS.LOAN_SUMMARY_TOTAL_PAID}: ${formatBRL(result.totalPaid)}`,
    ];
    Share.share({ message: TEXTS.LOAN_SUMMARY_SHARE_MESSAGE(lines) }).catch(() => undefined);
  };

  const handleExportPdf = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await exportSimulationPdf(input);
    } catch {
      setMessage(TEXTS.LOAN_SUMMARY_EXPORT_ERROR);
    } finally {
      setExporting(false);
    }
  };

  const handleEdit = () => {
    if (cameFromForm) router.back();
    else router.push({ pathname: '/loan/form', params: toLoanParams(input) });
  };

  const summary = <SummaryHeader input={input} result={result} results={results} balances={balances} />;
  const scheduleTitle = <ScheduleTitle allExpanded={allExpanded} onToggleAll={toggleAll} />;
  const tableFooter = <View style={[styles.tableFooter, { backgroundColor: theme.colors.surface }]} />;
  const editButton = (
    <Button
      mode="outlined"
      icon="pencil-outline"
      onPress={handleEdit}
      style={styles.button}
      contentStyle={styles.buttonContent}
    >
      {TEXTS.BUTTON_EDIT}
    </Button>
  );

  const scheduleList = (
    <FlatList
      ref={listRef}
      data={scheduleItems}
      keyExtractor={keyExtractor}
      renderItem={renderItem}
      ListHeaderComponent={
        isWide ? (
          scheduleTitle
        ) : (
          <>
            {summary}
            {scheduleTitle}
          </>
        )
      }
      ListFooterComponent={
        isWide ? (
          tableFooter
        ) : (
          <>
            {tableFooter}
            {editButton}
          </>
        )
      }
      style={isWide ? styles.wideSchedule : undefined}
      contentContainerStyle={isWide ? styles.wideScheduleContent : styles.content}
      onScroll={handleScroll}
      scrollEventThrottle={100}
      initialNumToRender={20}
      windowSize={11}
    />
  );

  return (
    <>
      <ScreenHeader title={TEXTS.LOAN_SUMMARY_TITLE} hideThemeMenu={!isWide}>
        <Appbar.Action
          icon="file-pdf-box"
          onPress={handleExportPdf}
          disabled={exporting}
          accessibilityLabel={TEXTS.LOAN_SUMMARY_EXPORT_PDF}
        />
        <Appbar.Action icon="share-variant-outline" onPress={handleShare} accessibilityLabel={TEXTS.LOAN_SUMMARY_SHARE} />
        <Appbar.Action
          icon={saved ? 'bookmark' : 'bookmark-outline'}
          onPress={handleSave}
          accessibilityLabel={saved ? TEXTS.LOAN_SUMMARY_SAVED : TEXTS.LOAN_SUMMARY_SAVE}
        />
      </ScreenHeader>

      {isWide ? (
        // Tela larga: resumo numa coluna com rolagem própria e a tabela ao lado.
        <View style={styles.wideLayout}>
          <ScrollView style={styles.sidePanel} contentContainerStyle={styles.sidePanelContent}>
            {summary}
            {editButton}
          </ScrollView>
          {scheduleList}
        </View>
      ) : (
        scheduleList
      )}

      <FAB
        icon="arrow-up"
        size="small"
        visible={showScrollTop}
        onPress={() => listRef.current?.scrollToOffset({ offset: 0, animated: true })}
        accessibilityLabel={TEXTS.LOAN_SUMMARY_SCROLL_TOP}
        style={styles.fab}
      />

      <Snackbar visible={message !== ''} onDismiss={() => setMessage('')} duration={2500}>
        {message}
      </Snackbar>
    </>
  );
}

type SummaryHeaderProps = Readonly<{
  input: LoanInput;
  result: LoanResult;
  results: Record<LoanInput['system'], LoanResult>;
  balances: number[];
}>;

function SummaryHeader({ input, result, results, balances }: SummaryHeaderProps) {
  const theme = useAppTheme();
  const savings = results.price.totalInterest - results.sac.totalInterest;
  const downPaymentRatio = (input.downPayment / input.propertyValue) * 100;
  const withCosts = hasCosts(input.costs);
  // Com seguros, TR ou extras que reduzem a parcela, a Price deixa de ter parcela fixa.
  const fixedPayment = isFixedPayment(input);
  const firstInstallment = result.schedule[0];

  return (
    <View style={styles.header}>
      <Card mode="contained" style={[styles.card, styles.heroCard, { backgroundColor: theme.colors.hero }]}>
        <Card.Content>
          <Text variant="labelLarge" style={[styles.heroLabel, { color: theme.colors.onHeroMuted }]}>
            {fixedPayment ? TEXTS.LOAN_SUMMARY_FIXED_PAYMENT : TEXTS.LOAN_SUMMARY_FIRST_PAYMENT}
          </Text>
          <Text variant="displaySmall" style={[styles.heroValue, { color: theme.colors.onHero }]}>
            {formatBRL(result.firstPayment)}
          </Text>
          <View style={styles.heroFooter}>
            <Text variant="bodyMedium" style={{ color: theme.colors.onHeroMuted, flexShrink: 1 }}>
              {fixedPayment ? '' : TEXTS.LOAN_SUMMARY_LAST_PAYMENT(formatBRL(result.lastPayment), result.lastPayment > result.firstPayment)}
            </Text>
            <Chip
              compact
              icon={input.system === 'sac' ? 'trending-down' : 'trending-neutral'}
              style={{ backgroundColor: theme.colors.heroChip }}
              textStyle={{ color: theme.colors.onHero }}
              theme={{ colors: { onSurfaceVariant: theme.colors.onHero } }}
            >
              {systemLabel(input.system)}
            </Chip>
          </View>
        </Card.Content>
      </Card>

      <Card mode="elevated" style={styles.card}>
        <Card.Content>
          <Text variant="titleMedium" style={styles.cardTitle}>{TEXTS.LOAN_SUMMARY_DETAILS}</Text>
          <InfoRow label={TEXTS.LOAN_SUMMARY_PROPERTY_VALUE} value={formatBRL(input.propertyValue)} />
          <InfoRow
            label={TEXTS.LOAN_SUMMARY_DOWN_PAYMENT}
            value={`${formatBRL(input.downPayment)} (${formatPercent(downPaymentRatio, 1)})`}
          />
          <InfoRow label={TEXTS.LOAN_SUMMARY_LOAN_AMOUNT} value={formatBRL(result.principal)} />
          <InfoRow
            label={TEXTS.LOAN_SUMMARY_INTEREST_RATE}
            value={TEXTS.LOAN_SUMMARY_RATE_VALUE(formatPercent(input.annualRate), formatPercent(result.monthlyRate * 100, 4))}
          />
          <InfoRow label={TEXTS.LOAN_SUMMARY_LOAN_TERM} value={TEXTS.LOAN_SUMMARY_TERM_VALUE(input.years, result.months)} />
          <Divider style={styles.divider} />
          <InfoRow label={TEXTS.LOAN_SUMMARY_TOTAL_INTEREST} value={formatBRL(result.totalInterest)} />
          {withCosts && <InfoRow label={TEXTS.LOAN_SUMMARY_TOTAL_CHARGES} value={formatBRL(result.totalCharges)} />}
          {result.totalCorrection > 0 && (
            <InfoRow label={TEXTS.LOAN_SUMMARY_TOTAL_CORRECTION} value={formatBRL(result.totalCorrection)} />
          )}
          <InfoRow label={TEXTS.LOAN_SUMMARY_TOTAL_PAID} value={formatBRL(result.totalPaid)} emphasis />
        </Card.Content>
      </Card>

      {hasPrepayment(input.prepayment) && <ExtraCard input={input} result={result} />}

      <Card mode="elevated" style={styles.card}>
        <Card.Content>
          <Text variant="titleMedium" style={styles.cardTitle}>{TEXTS.LOAN_SUMMARY_COSTS}</Text>
          {withCosts && firstInstallment ? (
            <>
              <InfoRow
                label={TEXTS.LOAN_SUMMARY_COSTS_INSURANCE}
                value={formatBRL(firstInstallment.insurance)}
              />
              <InfoRow label={TEXTS.LOAN_SUMMARY_COSTS_ADMIN_FEE} value={formatBRL(firstInstallment.adminFee)} />
              {input.costs!.trRate > 0 && (
                <Text variant="bodySmall" style={[styles.costsNote, { color: theme.colors.onSurfaceVariant }]}>
                  {TEXTS.LOAN_SUMMARY_COSTS_TR(formatPercent(input.costs!.trRate, 4))}. {TEXTS.LOAN_SUMMARY_COSTS_VARIABLE}
                </Text>
              )}
            </>
          ) : (
            <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
              {TEXTS.LOAN_SUMMARY_COSTS_NONE}
            </Text>
          )}
        </Card.Content>
      </Card>

      <Card mode="elevated" style={styles.card}>
        <Card.Content>
          <Text variant="titleMedium" style={styles.cardTitle}>{TEXTS.LOAN_SUMMARY_COMPARISON}</Text>
          <View style={styles.comparisonRow}>
            {(['sac', 'price'] as const).map((system) => {
              const selected = system === input.system;
              return (
                <View
                  key={system}
                  style={[
                    styles.comparisonColumn,
                    {
                      borderColor: selected ? theme.colors.primary : theme.colors.outlineVariant,
                      backgroundColor: selected ? theme.colors.elevation.level2 : 'transparent',
                    },
                  ]}
                >
                  <Text variant="labelLarge" style={{ color: selected ? theme.colors.primary : theme.colors.onSurface }}>
                    {systemLabel(system)}
                  </Text>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    {TEXTS.LOAN_SUMMARY_COMPARISON_FIRST}
                  </Text>
                  <Text variant="bodyLarge">{formatBRL(results[system].firstPayment)}</Text>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    {TEXTS.LOAN_SUMMARY_TOTAL_PAID}
                  </Text>
                  <Text variant="bodyLarge">{formatBRL(results[system].totalPaid)}</Text>
                </View>
              );
            })}
          </View>
          {savings > 0.5 && (
            <Text variant="bodyMedium" style={[styles.comparisonNote, { color: theme.colors.success }]}>
              {TEXTS.LOAN_SUMMARY_COMPARISON_SAVINGS(formatBRL(savings))}
            </Text>
          )}
        </Card.Content>
      </Card>

      <Card mode="elevated" style={styles.card}>
        <Card.Content>
          <Text variant="titleMedium" style={styles.cardTitle}>{TEXTS.LOAN_SUMMARY_CHART_TITLE}</Text>
          <BalanceChart balances={balances} />
        </Card.Content>
      </Card>
    </View>
  );
}

type ExtraCardProps = Readonly<{ input: LoanInput; result: LoanResult }>;

function ExtraCard({ input, result }: ExtraCardProps) {
  const theme = useAppTheme();
  const savings = useMemo(() => prepaymentSavings(input, result), [input, result]);
  const muted = { color: theme.colors.onSurfaceVariant };

  return (
    <Card mode="elevated" style={styles.card}>
      <Card.Content>
        <Text variant="titleMedium" style={styles.cardTitle}>{TEXTS.LOAN_SUMMARY_EXTRA}</Text>
        <Text variant="bodySmall" style={[styles.extraNote, muted]}>
          {input.prepayment?.mode === 'term' ? TEXTS.LOAN_SUMMARY_EXTRA_NOTE_TERM : TEXTS.LOAN_SUMMARY_EXTRA_NOTE_PAYMENT}
        </Text>
        <InfoRow label={TEXTS.LOAN_SUMMARY_EXTRA_TOTAL} value={formatBRL(result.totalExtra)} />
        <InfoRow label={TEXTS.LOAN_SUMMARY_EXTRA_PAYOFF} value={TEXTS.DURATION(result.schedule.length)} />
        {savings.monthsSaved > 0 && (
          <InfoRow label={TEXTS.LOAN_SUMMARY_EXTRA_TIME_SAVED} value={TEXTS.DURATION(savings.monthsSaved)} />
        )}
        <InfoRow label={TEXTS.LOAN_SUMMARY_EXTRA_INTEREST_SAVED} value={formatBRL(savings.interestSaved)} />
        <Divider style={styles.divider} />
        <InfoRow label={TEXTS.LOAN_SUMMARY_EXTRA_TOTAL_SAVED} value={formatBRL(savings.totalSaved)} emphasis />
        {hasCosts(input.costs) && (
          <Text variant="bodySmall" style={[styles.costsNote, muted]}>
            {TEXTS.LOAN_SUMMARY_EXTRA_SAVED_NOTE}
          </Text>
        )}
      </Card.Content>
    </Card>
  );
}

type ScheduleTitleProps = Readonly<{ allExpanded: boolean; onToggleAll: () => void }>;

function ScheduleTitle({ allExpanded, onToggleAll }: ScheduleTitleProps) {
  const theme = useAppTheme();

  return (
    <View style={styles.scheduleSection}>
      <View style={styles.scheduleTitleRow}>
        <View style={styles.scheduleTitleText}>
          <Text variant="titleMedium">{TEXTS.LOAN_SUMMARY_SCHEDULE}</Text>
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
            {TEXTS.LOAN_SUMMARY_SCHEDULE_HINT}
          </Text>
        </View>
        <Button
          compact
          icon={allExpanded ? 'unfold-less-horizontal' : 'unfold-more-horizontal'}
          onPress={onToggleAll}
        >
          {allExpanded ? TEXTS.LOAN_SUMMARY_COLLAPSE_ALL : TEXTS.LOAN_SUMMARY_EXPAND_ALL}
        </Button>
      </View>
      <ScheduleHeader />
    </View>
  );
}
