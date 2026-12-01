import type { Transaction } from '@nido/application';
import { Button, Stack, Text } from '@nido/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image, StyleSheet } from 'react-native';
import { useContainer } from '@/composition/container-context';
import { queryKeys } from '@/shared/data/query-keys';
import { errorMessage, unwrap } from '@/shared/data/result-query';
import { photoPicker } from '@/shared/platform/photo-picker';
import { strings } from '../strings';

const PREVIEW_HEIGHT = 220;
const styles = StyleSheet.create({
  preview: { width: '100%', height: PREVIEW_HEIGHT, borderRadius: 12 },
});

/** Foto del ticket de un movimiento: tomarla o verla. */
export function ReceiptPhoto({ transaction }: { readonly transaction: Transaction }) {
  const { closing } = useContainer();
  const queryClient = useQueryClient();
  const path = transaction.receiptPath;
  const url = useQuery({
    queryKey: ['receipt', path ?? ''],
    queryFn: () => unwrap(closing.receiptUrl.execute(path ?? '')),
    enabled: Boolean(path),
  });
  const attach = useMutation({
    mutationFn: async () => {
      const jpeg = await photoPicker.pickJpeg();
      return jpeg ? unwrap(closing.attachReceipt.execute(transaction, jpeg)) : null;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.transactions }),
  });
  if (!photoPicker.isSupported() && !path) return null;
  return (
    <Stack gap="xs">
      {url.data ? (
        <Image
          source={{ uri: url.data }}
          style={styles.preview}
          accessibilityLabel={strings.detail.receipt}
        />
      ) : null}
      {photoPicker.isSupported() ? (
        <Button
          label={path ? strings.detail.replaceReceipt : strings.detail.addReceipt}
          variant="secondary"
          onPress={() => attach.mutate()}
          loading={attach.isPending}
        />
      ) : null}
      {attach.error ? (
        <Text tone="danger" accessibilityRole="alert">
          {errorMessage(attach.error)}
        </Text>
      ) : null}
    </Stack>
  );
}
