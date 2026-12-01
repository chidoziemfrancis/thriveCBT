import { router } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';

import BackButton from '@/components/ui/BackButton';
import Screen from '@/components/ui/Screen';
import { ResearcherPhoto } from '@/features/assignment';
import { signOut } from '@/features/auth/signOut';
import SettingsRow, { SettingsGroup } from '@/features/profile/components/SettingsRow';
import { hoursSummary } from '@/features/researcher/schedule';
import {
  useSaveResearcherSettings,
  useUpdateResearcherProfile,
} from '@/features/researcher/hooks/useResearcherAccount';
import { useResearcher } from '@/features/researcher/useResearcher';
import { colors, fonts } from '@/theme';

export default function ResearcherSettingsScreen() {
  const { researcher, students, settings } = useResearcher();
  const updateProfile = useUpdateResearcherProfile();
  const saveSettings = useSaveResearcherSettings();

  if (!researcher) {
    return (
      <Screen>
        <BackButton />
      </Screen>
    );
  }

  function confirmLogOut() {
    Alert.alert('Log out?', 'You’ll need your email and password to sign back in.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          router.dismissAll();
          router.replace('/');
        },
      },
    ]);
  }

  return (
    <Screen>
      <BackButton />

      <View style={styles.header}>
        <View style={styles.photo}>
          <ResearcherPhoto researcher={researcher} initialsStyle={styles.photoInitials} />
        </View>
        <View style={styles.headerText}>
          <Text style={styles.name}>{researcher.name}</Text>
          <Text style={styles.title}>{researcher.title}</Text>
        </View>
      </View>

      <View style={styles.list}>
        <SettingsGroup first>
          <SettingsRow
            icon="pencil"
            label="Name"
            value={researcher.name}
            action="Edit"
            onPress={() => router.push('/researcher/edit-profile')}
          />
          <SettingsRow
            icon="document"
            label="Bio for students"
            detail={researcher.bio}
            action="Edit"
            onPress={() => router.push('/researcher/edit-profile')}
          />
        </SettingsGroup>

        <SettingsGroup>
          <SettingsRow
            icon="clock"
            label="Availability"
            value={hoursSummary(settings.hours)}
            onPress={() => router.push('/researcher/availability')}
          />
          <SettingsRow
            kind="static"
            icon="people"
            label="Caseload limit"
            detail={`${students.length} students now · set by the study team`}
            value={String(researcher.capacity)}
          />
          <SettingsRow
            kind="toggle"
            icon="checkCircle"
            label="Accepting new students"
            detail={
              researcher.accepting
                ? 'New students can be matched with you'
                : 'You won’t be matched with new students'
            }
            on={researcher.accepting}
            onChange={(on) => updateProfile.mutate({ accepting: on })}
          />
          <SettingsRow
            icon="userPlus"
            label="Invite a student"
            value={researcher.inviteCode}
            onPress={() => router.push('/researcher/invite')}
          />
        </SettingsGroup>

        <SettingsGroup>
          <SettingsRow
            kind="toggle"
            icon="chat"
            label="New messages"
            on={settings.notify.messages}
            onChange={(on) =>
              saveSettings.mutate({ ...settings, notify: { ...settings.notify, messages: on } })
            }
          />
          <SettingsRow
            kind="static"
            icon="shield"
            label="Urgent alerts"
            value="Always on"
            detail="Safety alerts always reach you"
          />
          <SettingsRow
            kind="toggle"
            icon="video"
            label="Call reminders"
            on={settings.notify.calls}
            onChange={(on) =>
              saveSettings.mutate({ ...settings, notify: { ...settings.notify, calls: on } })
            }
          />
        </SettingsGroup>

        <SettingsGroup>
          <SettingsRow icon="logout" label="Log out" danger onPress={confirmLogOut} />
        </SettingsGroup>
      </View>
    </Screen>
  );
}

const PHOTO = 56;

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 16 },
  photo: {
    width: PHOTO,
    height: PHOTO,
    borderRadius: PHOTO / 2,
    backgroundColor: colors.lavender,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoInitials: { fontFamily: fonts.heavy, fontSize: 20, color: colors.lavenderInk },
  headerText: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.heavy, fontSize: 22, color: colors.ink },
  title: { fontFamily: fonts.medium, fontSize: 14, color: colors.inkMuted },
  list: { marginTop: 18 },
});
