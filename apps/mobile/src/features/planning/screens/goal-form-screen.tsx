import { CalendarDate, Money } from '@nido/domain';
import {
  Button,
  ChipGroup,
  DateField,
  Screen,
  ScreenHeader,
  Section,
  Stack,
  Surface,
  Text,
  TextField,
} from '@nido/ui';
import { useState } from 'react';
import { errorMessage } from '@/shared/data/result-query';
import { useGoalActions } from '../hooks/use-planning';
import { strings } from '../strings';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const pesosOrZero = (text: string): Money => {
  const money = Money.fromPesos(Number(text.replace(/,/g, '')) || 0);
  return money.ok ? money.value : Money.zero();
};

export function GoalFormScreen({ onDone }: { readonly onDone: (goalId?: string) => void }) {
  const { create } = useGoalActions();
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [saved, setSaved] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [scope, setScope] = useState<'shared' | 'personal'>('shared');
  const [project, setProject] = useState('');
  const [milestoneLabel, setMilestoneLabel] = useState('');
  const [milestoneAmount, setMilestoneAmount] = useState('');
  const [milestoneDate, setMilestoneDate] = useState('');

  const hasMilestone =
    milestoneLabel.trim() && milestoneAmount.trim() && ISO_DATE.test(milestoneDate);
  const canSubmit = name.trim() && target.trim() && ISO_DATE.test(dueDate);

  const submit = () =>
    create.mutate(
      {
        name,
        target: pesosOrZero(target),
        saved: pesosOrZero(saved),
        dueDate: CalendarDate.parse(dueDate),
        scope,
        project: project.trim() || null,
        milestones: hasMilestone
          ? [
              {
                label: milestoneLabel.trim(),
                amount: pesosOrZero(milestoneAmount),
                dueDate: CalendarDate.parse(milestoneDate),
              },
            ]
          : [],
      },
      { onSuccess: (goal) => onDone(goal.id) },
    );

  return (
    <Screen>
      <ScreenHeader title={strings.goalForm.title} onBack={() => onDone()} />
      <TextField
        label={strings.goalForm.name}
        placeholder={strings.goalForm.namePlaceholder}
        value={name}
        onChangeText={setName}
      />
      <Stack direction="row" gap="sm">
        <Stack fill>
          <TextField
            label={strings.goalForm.target}
            value={target}
            onChangeText={setTarget}
            inputMode="decimal"
          />
        </Stack>
        <Stack fill>
          <TextField
            label={strings.goalForm.saved}
            value={saved}
            onChangeText={setSaved}
            inputMode="decimal"
          />
        </Stack>
      </Stack>
      <DateField label={strings.goalForm.dueDate} value={dueDate} onChange={setDueDate} />
      <Stack gap="xs">
        <Text variant="label" tone="textSecondary">
          {strings.goalForm.scope}
        </Text>
        <ChipGroup
          accessibilityLabel={strings.goalForm.scope}
          options={[
            { value: 'shared', label: strings.goals.shared },
            { value: 'personal', label: strings.goals.mine },
          ]}
          value={scope}
          onChange={setScope}
        />
      </Stack>
      <TextField
        label={strings.goalForm.project}
        placeholder={strings.goalForm.projectPlaceholder}
        value={project}
        onChangeText={setProject}
      />
      <Section title={strings.goalForm.milestone}>
        <Surface padding="md">
          <Stack gap="sm">
            <TextField
              label={strings.goalForm.milestoneLabel}
              placeholder={strings.goalForm.milestonePlaceholder}
              value={milestoneLabel}
              onChangeText={setMilestoneLabel}
            />
            <TextField
              label={strings.goalForm.milestoneAmount}
              value={milestoneAmount}
              onChangeText={setMilestoneAmount}
              inputMode="decimal"
            />
            <DateField
              label={strings.goalForm.milestoneDate}
              value={milestoneDate}
              onChange={setMilestoneDate}
            />
          </Stack>
        </Surface>
      </Section>
      {create.error ? (
        <Text tone="danger" accessibilityRole="alert">
          {errorMessage(create.error)}
        </Text>
      ) : null}
      <Button
        label={strings.goalForm.create}
        onPress={submit}
        loading={create.isPending}
        disabled={!canSubmit}
        fullWidth
      />
    </Screen>
  );
}
