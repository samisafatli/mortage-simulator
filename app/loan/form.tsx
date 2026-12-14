import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View, type TextInputInstance } from 'react-native';
import { Button, Card, HelperText, IconButton, SegmentedButtons, Switch, Text, TextInput } from 'react-native-paper';

import ScreenHeader from '@/components/ScreenHeader';
import { TEXTS } from '@/constants/texts';
import { useAppTheme } from '@/constants/theme';
import {
  annualToMonthlyRate,
  hasCosts,
  hasPrepayment,
  type AmortizationSystem,
  type ExtraFrequency,
  type LoanCosts,
  type LoanInput,
  type PrepaymentMode,
} from '@/lib/amortization';
import {
  formatBRL,
  formatPercent,
  maskCurrency,
  maskInteger,
  maskRate,
  parseDigits,
  parseRate,
} from '@/lib/format';
import {
  hasErrors,
  isLowDownPayment,
  parseLoanParams,
  toLoanParams,
  LIMITS,
  validateLoanInput,
  type LoanErrors,
  type LoanField,
  type LoanParams,
} from '@/lib/validation';
import { styles } from '@/styles/form.styles';

// O TextInput do Paper repassa a ref para o TextInput nativo.
type InputRef = TextInputInstance;

/** Valores típicos usados quando o usuário liga "Seguros e taxas". */
const DEFAULT_COSTS: LoanCosts = { mipRate: 0.025, dfiRate: 0.0071, adminFee: 25, trRate: 0 };

const COST_RATE_DECIMALS = 4;
const rateToText = (value: number) => maskRate(String(value), COST_RATE_DECIMALS);

/** Amortização extra como editada no formulário. */
type ExtraDraft = { key: number; amountText: string; monthText: string; frequency: ExtraFrequency };

let nextExtraKey = 0;
const newExtra = (extra?: Partial<Omit<ExtraDraft, 'key'>>): ExtraDraft => ({
  key: nextExtraKey++,
  amountText: '',
  monthText: '12',
  frequency: 'once',
  ...extra,
});

export default function LoanFormScreen() {
  const router = useRouter();
  const theme = useAppTheme();
  const initial = parseLoanParams(useLocalSearchParams<LoanParams>());

  const [system, setSystem] = useState<AmortizationSystem>(initial?.system ?? 'sac');
  const [propertyText, setPropertyText] = useState(initial ? maskCurrency(String(initial.propertyValue)) : '');
  const [downPaymentText, setDownPaymentText] = useState(initial ? maskCurrency(String(initial.downPayment)) : '');
  const [rateText, setRateText] = useState(initial ? maskRate(String(initial.annualRate)) : '');
  const [yearsText, setYearsText] = useState(initial ? String(initial.years) : '');
  const [submitted, setSubmitted] = useState(false);

  const initialCosts = hasCosts(initial?.costs) ? initial.costs : DEFAULT_COSTS;
  const [costsEnabled, setCostsEnabled] = useState(hasCosts(initial?.costs));
  const [mipText, setMipText] = useState(rateToText(initialCosts.mipRate));
  const [dfiText, setDfiText] = useState(rateToText(initialCosts.dfiRate));
  const [adminFeeText, setAdminFeeText] = useState(maskCurrency(String(initialCosts.adminFee)));
  const [trText, setTrText] = useState(rateToText(initialCosts.trRate));

  const initialPrepayment = hasPrepayment(initial?.prepayment) ? initial.prepayment : undefined;
  const [extrasEnabled, setExtrasEnabled] = useState(!!initialPrepayment);
  const [extraMode, setExtraMode] = useState<PrepaymentMode>(initialPrepayment?.mode ?? 'term');
  const [extras, setExtras] = useState<ExtraDraft[]>(() =>
    initialPrepayment
      ? initialPrepayment.items.map((item) =>
          newExtra({
            amountText: maskCurrency(String(item.amount)),
            monthText: String(item.month),
            frequency: item.frequency,
          }),
        )
      : [newExtra()],
  );

  const updateExtra = (key: number, change: Partial<ExtraDraft>) =>
    setExtras((current) => current.map((extra) => (extra.key === key ? { ...extra, ...change } : extra)));
  const removeExtra = (key: number) => setExtras((current) => current.filter((extra) => extra.key !== key));
  const addExtra = () => setExtras((current) => [...current, newExtra()]);

  const downPaymentRef = useRef<InputRef>(null);
  const rateRef = useRef<InputRef>(null);
  const yearsRef = useRef<InputRef>(null);
  const dfiRef = useRef<InputRef>(null);
  const adminFeeRef = useRef<InputRef>(null);
  const trRef = useRef<InputRef>(null);

  const input: LoanInput = {
    propertyValue: parseDigits(propertyText),
    downPayment: parseDigits(downPaymentText),
    annualRate: parseRate(rateText),
    years: parseDigits(yearsText),
    system,
    ...(costsEnabled && {
      costs: {
        mipRate: parseRate(mipText),
        dfiRate: parseRate(dfiText),
        adminFee: parseDigits(adminFeeText),
        trRate: parseRate(trText),
      },
    }),
    ...(extrasEnabled &&
      extras.length > 0 && {
        prepayment: {
          mode: extraMode,
          items: extras.map((extra) => ({
            month: parseDigits(extra.monthText),
            amount: parseDigits(extra.amountText),
            frequency: extra.frequency,
          })),
        },
      }),
  };

  // Depois da primeira tentativa de envio, os erros acompanham a digitação.
  const errors: LoanErrors = submitted ? validateLoanInput(input) : {};

  const financed = Math.max(input.propertyValue - input.downPayment, 0);
  const downPaymentRatio = input.propertyValue > 0 ? (input.downPayment / input.propertyValue) * 100 : 0;

  const handleCalculate = () => {
    setSubmitted(true);
    if (hasErrors(validateLoanInput(input))) return;
    router.push({ pathname: '/loan/summary', params: { ...toLoanParams(input), origin: 'form' } });
  };

  const helper = (field: LoanField, hint?: string, warning?: string) => {
    if (errors[field]) {
      return <HelperText type="error">{errors[field]}</HelperText>;
    }
    if (warning) {
      return <HelperText type="info" style={{ color: theme.colors.warning }}>{warning}</HelperText>;
    }
    return <HelperText type="info" visible={!!hint}>{hint ?? ' '}</HelperText>;
  };

  return (
    <>
      <ScreenHeader title={TEXTS.LOAN_FORM_TITLE} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Text variant="titleMedium" style={styles.sectionTitle}>{TEXTS.AMORTIZATION_SYSTEM}</Text>
          <SegmentedButtons
            value={system}
            onValueChange={(value) => setSystem(value as AmortizationSystem)}
            buttons={[
              { value: 'sac', label: TEXTS.AMORTIZATION_SAC, icon: 'trending-down' },
              { value: 'price', label: TEXTS.AMORTIZATION_PRICE, icon: 'trending-neutral' },
            ]}
          />
          <Text variant="bodySmall" style={[styles.systemDescription, { color: theme.colors.onSurfaceVariant }]}>
            {system === 'sac' ? TEXTS.AMORTIZATION_SAC_DESCRIPTION : TEXTS.AMORTIZATION_PRICE_DESCRIPTION}
          </Text>

          <TextInput
            mode="outlined"
            label={TEXTS.LOAN_FORM_PROPERTY_VALUE}
            placeholder="R$ 500.000"
            keyboardType="number-pad"
            returnKeyType="next"
            value={propertyText}
            onChangeText={(text) => setPropertyText(maskCurrency(text))}
            onSubmitEditing={() => downPaymentRef.current?.focus()}
            error={!!errors.propertyValue}
            left={<TextInput.Icon icon="home-outline" />}
            style={styles.field}
          />
          {helper('propertyValue')}

          <TextInput
            ref={downPaymentRef}
            mode="outlined"
            label={TEXTS.LOAN_FORM_DOWN_PAYMENT}
            placeholder="R$ 100.000"
            keyboardType="number-pad"
            returnKeyType="next"
            value={downPaymentText}
            onChangeText={(text) => setDownPaymentText(maskCurrency(text))}
            onSubmitEditing={() => rateRef.current?.focus()}
            error={!!errors.downPayment}
            left={<TextInput.Icon icon="cash" />}
            style={styles.field}
          />
          {helper(
            'downPayment',
            input.propertyValue > 0 && input.downPayment > 0
              ? TEXTS.LOAN_FORM_DOWN_PAYMENT_HINT(formatPercent(downPaymentRatio, 1))
              : undefined,
            input.propertyValue > 0 && downPaymentText !== '' && isLowDownPayment(input)
              ? TEXTS.LOAN_FORM_LOW_DOWN_PAYMENT
              : undefined,
          )}

          <TextInput
            ref={rateRef}
            mode="outlined"
            label={TEXTS.LOAN_FORM_INTEREST_RATE}
            placeholder="10,5"
            keyboardType="decimal-pad"
            returnKeyType="next"
            value={rateText}
            onChangeText={(text) => setRateText(maskRate(text))}
            onSubmitEditing={() => yearsRef.current?.focus()}
            error={!!errors.annualRate}
            left={<TextInput.Icon icon="percent-outline" />}
            right={<TextInput.Affix text={TEXTS.LOAN_FORM_RATE_SUFFIX} />}
            style={styles.field}
          />
          {helper(
            'annualRate',
            input.annualRate > 0
              ? TEXTS.LOAN_FORM_RATE_HINT(formatPercent(annualToMonthlyRate(input.annualRate) * 100, 4))
              : undefined,
          )}

          <TextInput
            ref={yearsRef}
            mode="outlined"
            label={TEXTS.LOAN_FORM_LOAN_TERM}
            placeholder="30"
            keyboardType="number-pad"
            returnKeyType="done"
            value={yearsText}
            onChangeText={(text) => setYearsText(maskInteger(text, 2))}
            onSubmitEditing={handleCalculate}
            error={!!errors.years}
            left={<TextInput.Icon icon="calendar-month-outline" />}
            right={<TextInput.Affix text={TEXTS.LOAN_FORM_TERM_SUFFIX} />}
            style={styles.field}
          />
          {helper('years', input.years > 0 ? TEXTS.LOAN_FORM_TERM_HINT(input.years * 12) : undefined)}

          <Card mode="outlined" style={styles.costsCard}>
            <Card.Content>
              <View style={styles.costsHeader}>
                <View style={styles.costsHeaderText}>
                  <Text variant="titleMedium">{TEXTS.LOAN_FORM_COSTS_TITLE}</Text>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    {TEXTS.LOAN_FORM_COSTS_DESCRIPTION}
                  </Text>
                </View>
                <Switch
                  value={costsEnabled}
                  onValueChange={setCostsEnabled}
                  accessibilityLabel={TEXTS.LOAN_FORM_COSTS_TITLE}
                />
              </View>

              {costsEnabled && (
                <View style={styles.costsFields}>
                  <Text variant="bodySmall" style={[styles.costsNote, { color: theme.colors.onSurfaceVariant }]}>
                    {TEXTS.LOAN_FORM_COSTS_NOTE}
                  </Text>

                  <TextInput
                    mode="outlined"
                    label={TEXTS.LOAN_FORM_MIP}
                    keyboardType="decimal-pad"
                    returnKeyType="next"
                    value={mipText}
                    onChangeText={(text) => setMipText(maskRate(text, COST_RATE_DECIMALS))}
                    onSubmitEditing={() => dfiRef.current?.focus()}
                    error={!!errors.mipRate}
                    right={<TextInput.Affix text={TEXTS.LOAN_FORM_MONTHLY_SUFFIX} />}
                    style={styles.field}
                  />
                  {helper('mipRate', TEXTS.LOAN_FORM_MIP_HINT)}

                  <TextInput
                    ref={dfiRef}
                    mode="outlined"
                    label={TEXTS.LOAN_FORM_DFI}
                    keyboardType="decimal-pad"
                    returnKeyType="next"
                    value={dfiText}
                    onChangeText={(text) => setDfiText(maskRate(text, COST_RATE_DECIMALS))}
                    onSubmitEditing={() => adminFeeRef.current?.focus()}
                    error={!!errors.dfiRate}
                    right={<TextInput.Affix text={TEXTS.LOAN_FORM_MONTHLY_SUFFIX} />}
                    style={styles.field}
                  />
                  {helper('dfiRate', TEXTS.LOAN_FORM_DFI_HINT)}

                  <TextInput
                    ref={adminFeeRef}
                    mode="outlined"
                    label={TEXTS.LOAN_FORM_ADMIN_FEE}
                    keyboardType="number-pad"
                    returnKeyType="next"
                    value={adminFeeText}
                    onChangeText={(text) => setAdminFeeText(maskCurrency(text))}
                    onSubmitEditing={() => trRef.current?.focus()}
                    error={!!errors.adminFee}
                    right={<TextInput.Affix text={TEXTS.LOAN_FORM_FEE_SUFFIX} />}
                    style={styles.field}
                  />
                  {helper('adminFee', TEXTS.LOAN_FORM_ADMIN_FEE_HINT)}

                  <TextInput
                    ref={trRef}
                    mode="outlined"
                    label={TEXTS.LOAN_FORM_TR}
                    keyboardType="decimal-pad"
                    returnKeyType="done"
                    value={trText}
                    onChangeText={(text) => setTrText(maskRate(text, COST_RATE_DECIMALS))}
                    onSubmitEditing={handleCalculate}
                    error={!!errors.trRate}
                    right={<TextInput.Affix text={TEXTS.LOAN_FORM_MONTHLY_SUFFIX} />}
                    style={styles.field}
                  />
                  {helper('trRate', TEXTS.LOAN_FORM_TR_HINT)}
                </View>
              )}
            </Card.Content>
          </Card>

          <Card mode="outlined" style={styles.costsCard}>
            <Card.Content>
              <View style={styles.costsHeader}>
                <View style={styles.costsHeaderText}>
                  <Text variant="titleMedium">{TEXTS.LOAN_FORM_EXTRA_TITLE}</Text>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    {TEXTS.LOAN_FORM_EXTRA_DESCRIPTION}
                  </Text>
                </View>
                <Switch
                  value={extrasEnabled}
                  onValueChange={setExtrasEnabled}
                  accessibilityLabel={TEXTS.LOAN_FORM_EXTRA_TITLE}
                />
              </View>

              {extrasEnabled && (
                <View style={styles.costsFields}>
                  <SegmentedButtons
                    value={extraMode}
                    onValueChange={(value) => setExtraMode(value as PrepaymentMode)}
                    buttons={[
                      { value: 'term', label: TEXTS.LOAN_FORM_EXTRA_MODE_TERM },
                      { value: 'payment', label: TEXTS.LOAN_FORM_EXTRA_MODE_PAYMENT },
                    ]}
                  />
                  <Text variant="bodySmall" style={[styles.systemDescription, { color: theme.colors.onSurfaceVariant, marginBottom: 0 }]}>
                    {extraMode === 'term' ? TEXTS.LOAN_FORM_EXTRA_MODE_TERM_HINT : TEXTS.LOAN_FORM_EXTRA_MODE_PAYMENT_HINT}
                  </Text>

                  {extras.map((extra, index) => {
                    const error = errors.extras?.[index];
                    return (
                      <View key={extra.key} style={[styles.extraItem, { borderTopColor: theme.colors.outlineVariant }]}>
                        <View style={styles.extraRow}>
                          <TextInput
                            mode="outlined"
                            label={TEXTS.LOAN_FORM_EXTRA_AMOUNT}
                            placeholder="R$ 10.000"
                            keyboardType="number-pad"
                            value={extra.amountText}
                            onChangeText={(text) => updateExtra(extra.key, { amountText: maskCurrency(text) })}
                            error={!!error}
                            style={styles.extraAmount}
                          />
                          <TextInput
                            mode="outlined"
                            label={TEXTS.LOAN_FORM_EXTRA_MONTH(extra.frequency)}
                            keyboardType="number-pad"
                            value={extra.monthText}
                            onChangeText={(text) => updateExtra(extra.key, { monthText: maskInteger(text, 3) })}
                            error={!!error}
                            style={styles.extraMonth}
                          />
                        </View>
                        <View style={styles.extraItemHeader}>
                          <SegmentedButtons
                            value={extra.frequency}
                            onValueChange={(value) => updateExtra(extra.key, { frequency: value as ExtraFrequency })}
                            density="small"
                            style={styles.extraFrequency}
                            buttons={[
                              { value: 'once', label: TEXTS.LOAN_FORM_EXTRA_ONCE },
                              { value: 'monthly', label: TEXTS.LOAN_FORM_EXTRA_MONTHLY },
                              { value: 'yearly', label: TEXTS.LOAN_FORM_EXTRA_YEARLY },
                            ]}
                          />
                          <IconButton
                            icon="delete-outline"
                            iconColor={theme.colors.error}
                            onPress={() => removeExtra(extra.key)}
                            accessibilityLabel={TEXTS.LOAN_FORM_EXTRA_REMOVE}
                          />
                        </View>
                        {error ? (
                          <HelperText type="error">{error}</HelperText>
                        ) : (
                          index === 0 && <HelperText type="info">{TEXTS.LOAN_FORM_EXTRA_MONTH_HINT}</HelperText>
                        )}
                      </View>
                    );
                  })}

                  {extras.length < LIMITS.maxExtraPayments && (
                    <Button icon="plus" mode="text" onPress={addExtra} style={styles.extraAdd}>
                      {TEXTS.LOAN_FORM_EXTRA_ADD}
                    </Button>
                  )}
                </View>
              )}
            </Card.Content>
          </Card>

          <Card mode="contained" style={[styles.financedCard, { backgroundColor: theme.colors.secondaryContainer }]}>
            <Card.Content style={styles.financedRow}>
              <Text variant="bodyLarge" style={{ color: theme.colors.onSecondaryContainer }}>
                {TEXTS.LOAN_FORM_FINANCED}
              </Text>
              <Text variant="titleLarge" style={{ color: theme.colors.onSecondaryContainer }}>
                {formatBRL(financed)}
              </Text>
            </Card.Content>
          </Card>

          <Button
            mode="contained"
            icon="calculator-variant"
            onPress={handleCalculate}
            style={styles.button}
            contentStyle={styles.buttonContent}
          >
            {TEXTS.LOAN_FORM_CALCULATE}
          </Button>
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}
