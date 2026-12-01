import type { Goal } from '@nido/application';
import { CalendarDate, Money } from '@nido/domain';
import {
  Button,
  DateField,
  OptionPicker,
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
import { useGoalActions, useGoalPlan } from '../hooks/use-planning';
import { strings } from '../strings';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const pesosOrZero = (text: string): Money => {
  const money = Money.fromPesos(Number(text.replace(/,/g, '')) || 0);
  return money.ok ? money.value : Money.zero();
};

const pesosText = (money: Money | undefined): string => (money ? String(money.toPesos()) : '');

/** Formulario de meta: nueva, o corrección de una existente si recibe `goal`. */
function GoalForm({
  goal,
  onDone,
}: {
  readonly goal?: Goal;
  readonly onDone: (goalId?: string) => void;
}) {
  const { create, update } = useGoalActions();
  const firstMilestone = goal?.milestones[0];
  const otherMilestones = goal?.milestones.slice(1) ?? [];
  const [name, setName] = useState(goal?.name ?? '');
  const [target, setTarget] = useState(pesosText(goal?.target));
  const [saved, setSaved] = useState('');
  const [dueDate, setDueDate] = useState(goal?.dueDate.toISO() ?? '');
  const [scope, setScope] = useState<'shared' | 'personal'>(goal?.scope ?? 'shared');
  const [project, setProject] = useState(goal?.project ?? '');
  const [milestoneLabel, setMilestoneLabel] = useState(firstMilestone?.label ?? '');
  const [milestoneAmount, setMilestoneAmount] = useState(pesosText(firstMilestone?.amount));
  const [milestoneDate, setMilestoneDate] = useState(firstMilestone?.dueDate.toISO() ?? '');
  const mutation = goal ? update : create;

  const hasMilestone =
    milestoneLabel.trim() && milestoneAmount.trim() && ISO_DATE.test(milestoneDate);
  const canSubmit = name.trim() && target.trim() && ISO_DATE.test(dueDate);

  const changes = () => ({
    name,
    target: pesosOrZero(target),
    dueDate: CalendarDate.parse(dueDate),
    scope,
    project: project.trim() || null,
    milestones: [
      ...(hasMilestone
        ? [
            {
              label: milestoneLabel.trim(),
              amount: pesosOrZero(milestoneAmount),
              dueDate: CalendarDate.parse(milestoneDate),
            },
          ]
        : []),
      ...otherMilestones.map(({ label, amount, dueDate: date }) => ({
        label,
        amount,
        dueDate: date,
      })),
    ],
  });

  const submit = () =>
    goal
      ? update.mutate({ id: goal.id, input: changes() }, { onSuccess: () => onDone(goal.id) })
      : create.mutate(
          { ...changes(), saved: pesosOrZero(saved) },
          { onSuccess: (created) => onDone(created.id) },
        );

  return (
    <Screen>
      <ScreenHeader
        title={goal ? strings.goalForm.editTitle : strings.goalForm.title}
        onBack={() => onDone()}
      />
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
        {goal ? null : (
          <Stack fill>
            <TextField
              label={strings.goalForm.saved}
              value={saved}
              onChangeText={setSaved}
              inputMode="decimal"
            />
          </Stack>
        )}
      </Stack>
      {goal ? (
        <Text variant="caption" tone="textSecondary">
          {strings.goalForm.savedHint}
        </Text>
      ) : null}
      <DateField label={strings.goalForm.dueDate} value={dueDate} onChange={setDueDate} />
      <Stack gap="xs">
        <Text variant="label" tone="textSecondary">
          {strings.goalForm.scope}
        </Text>
        <OptionPicker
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
            {otherMilestones.length > 0 ? (
              <Text variant="caption" tone="textSecondary">
                {strings.goalForm.otherMilestones(otherMilestones.length)}
              </Text>
            ) : null}
          </Stack>
        </Surface>
      </Section>
      {mutation.error ? (
        <Text tone="danger" accessibilityRole="alert">
          {errorMessage(mutation.error)}
        </Text>
      ) : null}
      <Button
        label={goal ? strings.goalForm.saveChanges : strings.goalForm.create}
        onPress={submit}
        loading={mutation.isPending}
        disabled={!canSubmit}
        fullWidth
      />
    </Screen>
  );
}

/** Nueva meta, o edición si recibe `id` (espera a tener la meta para llenar el formulario). */
export function GoalFormScreen({
  id,
  onDone,
}: {
  readonly id?: string;
  readonly onDone: (goalId?: string) => void;
}) {
  if (!id) return <GoalForm onDone={onDone} />;
  return <EditGoal id={id} onDone={onDone} />;
}

function EditGoal({
  id,
  onDone,
}: {
  readonly id: string;
  readonly onDone: (goalId?: string) => void;
}) {
  const plan = useGoalPlan(id);
  const goal = plan.data?.goal;
  return goal ? <GoalForm key={goal.id} goal={goal} onDone={onDone} /> : null;
}
