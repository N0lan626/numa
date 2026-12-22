import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Fragment } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BackButton, Bar, Card, IconTile, PressableScale, Screen } from '@/components/ui';
import { TIP_CATEGORIES, TIP_PRACTICE_COUNT, exampleLine, tipsOfCategory } from '@/data/tips';
import { getTipProgress } from '@/db/repo';
import type { Db } from '@/db/types';
import { useLoad } from '@/lib/useLoad';
import { colors, mono, type } from '@/theme';

const loader = (db: Db) => getTipProgress(db);

export default function TipCategoryScreen() {
  const { category } = useLocalSearchParams<{ category: string }>();
  const { data } = useLoad(loader);
  const cat = TIP_CATEGORIES.find((c) => c.id === category);
  const list = cat ? tipsOfCategory(cat.id) : [];
  if (!cat || !data) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  const done = list.filter((t) => data[t.id]?.mastered).length;
  return (
    <Screen bottom={40}>
      <BackButton onPress={() => router.back()} />
      <View style={{ marginTop: 6, gap: 4 }}>
        <Text style={type.label}>Astuces</Text>
        <Text style={[type.title, { fontSize: 28 }]}>{cat.title}</Text>
        <Text style={type.small}>
          Acquises : {done}/{list.length}
        </Text>
      </View>
      <Bar progress={done / list.length} height={4} />
      <Card padded={false} style={{ marginTop: 4 }}>
        {list.map((t, i) => {
          const p = data[t.id];
          const mastered = !!p?.mastered;
          return (
            <Fragment key={t.id}>
              {i > 0 ? <View style={styles.sep} /> : null}
              <PressableScale scaleTo={0.985} onPress={() => router.push({ pathname: '/tip/[id]', params: { id: t.id } })}>
                <View style={styles.row}>
                  <IconTile icon={mastered ? 'checkmark' : 'bulb-outline'} size={42} tone={mastered ? 'lime' : 'plain'} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{t.title}</Text>
                    <Text style={styles.example} numberOfLines={1}>
                      {exampleLine(t)}
                    </Text>
                  </View>
                  {mastered ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>ACQUISE</Text>
                    </View>
                  ) : p && p.best > 0 ? (
                    <Text style={styles.best}>
                      {p.best}/{TIP_PRACTICE_COUNT}
                    </Text>
                  ) : null}
                  <Ionicons name="chevron-forward" size={16} color={colors.muted} />
                </View>
              </PressableScale>
            </Fragment>
          );
        })}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 13 },
  sep: { height: 1, backgroundColor: colors.border, marginLeft: 68 },
  title: { color: colors.text, fontSize: 16, fontWeight: '600', letterSpacing: -0.2 },
  example: { color: colors.muted, fontFamily: mono, fontSize: 12, marginTop: 3 },
  badge: { backgroundColor: colors.limeDim, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  badgeText: { color: colors.lime, fontFamily: mono, fontSize: 10, fontWeight: '700', letterSpacing: 1.2 },
  best: { color: colors.muted, fontFamily: mono, fontSize: 12 },
});
