import {
  Button,
  Chip,
  EmptyState,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Stack,
  Surface,
  Text,
} from '@nido/ui';
import { useMemo, useState } from 'react';
import { QueryState } from '@/shared/components/query-state';
import { errorMessage } from '@/shared/data/result-query';
import { useTeachFormat, useUnrecognizedEvents } from '../hooks/use-capture';
import { strings, teachFieldOptions } from '../strings';
import {
  fieldOfWord,
  marksFrom,
  type TeachField,
  type TeachSelection,
  toggleWord,
  wordsOf,
} from '../teach-selection';

const FIELD_LABEL: Readonly<Record<TeachField, string>> = {
  amount: 'Monto',
  merchant: 'Comercio',
  last4: 'Tarjeta',
};

/** «Enseñar este formato»: se marca el monto, el comercio y la tarjeta tocando palabras. */
export function TeachFormatScreen({
  eventId,
  onDone,
}: {
  readonly eventId: string;
  readonly onDone: () => void;
}) {
  const events = useUnrecognizedEvents();
  const teach = useTeachFormat();
  const event = events.data?.find((candidate) => candidate.id === eventId);
  const words = useMemo(() => wordsOf(event?.message ?? ''), [event?.message]);
  const [field, setField] = useState<TeachField>('amount');
  const [selection, setSelection] = useState<TeachSelection>({});
  const marks = marksFrom(words, selection);

  if (teach.data) {
    return (
      <Screen>
        <ScreenHeader title={strings.teach.title} onBack={onDone} />
        <EmptyState
          icon="check"
          title={strings.teach.done(teach.data.recovered)}
          actionLabel={strings.teach.back}
          onAction={onDone}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader title={strings.teach.title} onBack={onDone} />
      <QueryState query={events}>
        {event ? (
          <Stack gap="md">
            <Text tone="textSecondary">{strings.teach.intro}</Text>
            <SegmentedControl
              accessibilityLabel={strings.teach.fieldLabel}
              options={teachFieldOptions}
              value={field}
              onChange={setField}
            />
            <Surface padding="md">
              <Stack direction="row" gap="xs" wrap>
                {words.map((word, index) => {
                  const marked = fieldOfWord(selection, index);
                  return (
                    <Chip
                      // biome-ignore lint/suspicious/noArrayIndexKey: las palabras del aviso no cambian de orden.
                      key={`${index}-${word}`}
                      label={marked ? `${word} · ${FIELD_LABEL[marked]}` : word}
                      selected={marked !== null}
                      onPress={() => setSelection((current) => toggleWord(current, field, index))}
                    />
                  );
                })}
              </Stack>
            </Surface>
            {!marks ? (
              <Text variant="caption" tone="textSecondary">
                {strings.teach.missingAmount}
              </Text>
            ) : null}
            {teach.error ? (
              <Text tone="danger" accessibilityRole="alert">
                {errorMessage(teach.error)}
              </Text>
            ) : null}
            <Button
              label={strings.teach.save}
              onPress={() => marks && teach.mutate({ event, marks })}
              disabled={!marks}
              loading={teach.isPending}
              fullWidth
            />
          </Stack>
        ) : (
          <EmptyState
            icon="check"
            title={strings.teach.notFound}
            actionLabel={strings.teach.back}
            onAction={onDone}
          />
        )}
      </QueryState>
    </Screen>
  );
}
