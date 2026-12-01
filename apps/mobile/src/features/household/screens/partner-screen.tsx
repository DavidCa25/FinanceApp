import { MAX_HOUSEHOLD_MEMBERS } from '@nido/application';
import {
  Avatar,
  Button,
  EmptyState,
  ListRow,
  Screen,
  ScreenHeader,
  Section,
  Stack,
  Surface,
  Text,
  TextField,
} from '@nido/ui';
import { useState } from 'react';
import { Share } from 'react-native';
import { errorMessage } from '@/shared/data/result-query';
import { MoveToPartnerHousehold } from '../components/move-to-partner-household';
import { useCreateInvite, useHousehold, useRenameHousehold } from '../hooks/use-household';
import { strings } from '../strings';

/** Nombre del hogar, que se puede cambiar. */
function HouseholdName({ name }: { readonly name: string }) {
  const rename = useRenameHousehold();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  if (!editing) {
    return (
      <Button label={strings.partner.rename} variant="ghost" onPress={() => setEditing(true)} />
    );
  }
  return (
    <Surface padding="md">
      <Stack gap="sm">
        <TextField label={strings.partner.householdName} value={value} onChangeText={setValue} />
        {rename.error ? (
          <Text tone="danger" accessibilityRole="alert">
            {errorMessage(rename.error)}
          </Text>
        ) : null}
        <Button
          label={strings.partner.saveName}
          disabled={!value.trim()}
          loading={rename.isPending}
          onPress={() => rename.mutate(value, { onSuccess: () => setEditing(false) })}
          fullWidth
        />
        <Button label={strings.partner.cancel} variant="ghost" onPress={() => setEditing(false)} />
      </Stack>
    </Surface>
  );
}

export function PartnerScreen({ onBack }: { readonly onBack: () => void }) {
  const household = useHousehold();
  const invite = useCreateInvite();
  const members = household.data?.members ?? [];
  const isComplete = members.length >= MAX_HOUSEHOLD_MEMBERS;
  const isAlone = members.length === 1;
  const code = invite.data?.code;

  return (
    <Screen>
      <ScreenHeader title={strings.partner.title} subtitle={household.data?.name} onBack={onBack} />
      {household.data ? (
        <HouseholdName key={household.data.name} name={household.data.name} />
      ) : null}

      <Section title={strings.partner.members} card>
        {members.map((member) => (
          <ListRow
            key={member.userId}
            title={member.displayName}
            subtitle={member.role === 'owner' ? strings.partner.owner : strings.partner.member}
            leading={
              <Avatar
                name={member.displayName}
                {...(member.avatarUrl ? { imageUrl: member.avatarUrl } : {})}
              />
            }
          />
        ))}
      </Section>

      {isComplete ? (
        <Surface tone="success">
          <Text tone="success">{strings.partner.complete}</Text>
        </Surface>
      ) : (
        <Surface tone="emphasis" radius="xxl" padding="lg">
          <Stack gap="sm">
            <Text variant="heading" tone="onEmphasis">
              {strings.partner.inviteTitle}
            </Text>
            <Text tone="onEmphasis">{strings.partner.inviteBody}</Text>
            {code ? (
              <Text
                variant="hero"
                tone="accent"
                align="center"
                accessibilityLabel={`Código ${code.split('').join(' ')}`}
              >
                {code}
              </Text>
            ) : null}
            {code ? (
              <Button
                label={strings.partner.share}
                icon="share"
                onPress={() => Share.share({ message: strings.partner.shareMessage(code) })}
                fullWidth
              />
            ) : (
              <Button
                label={strings.partner.generate}
                onPress={() => invite.mutate()}
                loading={invite.isPending}
                fullWidth
              />
            )}
          </Stack>
        </Surface>
      )}
      {invite.error ? (
        <EmptyState icon="close" tone="danger" title={errorMessage(invite.error)} />
      ) : null}
      {isAlone ? <MoveToPartnerHousehold /> : null}
    </Screen>
  );
}
