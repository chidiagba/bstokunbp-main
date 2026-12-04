import React, { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { normalizePhone } from '@/lib/phone';
import Colors from '@/constants/colors';

export default function PhoneAuth() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [cooldown, setCooldown] = useState(0);
  useEffect(() => { if (!cooldown) return; const timer = setTimeout(() => setCooldown(value => value - 1), 1000); return () => clearTimeout(timer); }, [cooldown]);
  const send = async () => {
    const normalized = sentTo || normalizePhone(phone);
    if (!normalized) return setMessage('Enter a valid mobile number, for example 08012345678.');
    setBusy(true); setMessage('');
    try {
      const { error } = await supabase.auth.signInWithOtp({ phone: normalized });
      if (error) throw error;
      setSentTo(normalized); setCooldown(60); setMessage('Enter the verification code sent by SMS.');
    } catch { setMessage('SMS could not be sent. Try again later or use email login.'); }
    finally { setBusy(false); }
  };
  const verify = async () => {
    if (!/^\d{6}$/.test(pin.trim())) return setMessage('Enter the 6-digit SMS code.');
    setBusy(true); setMessage('');
    try {
      const { error, data } = await supabase.auth.verifyOtp({ phone: sentTo, token: pin.trim(), type: 'sms' });
      if (error || !data.session) throw error;
      router.replace('/(tabs)/(home)');
    } catch { setMessage('The code is invalid or expired. Check it or request a new code.'); }
    finally { setBusy(false); }
  };
  const button = (label: string, action: () => void, disabled = false) => <Pressable accessibilityRole="button" disabled={busy || disabled} onPress={action} style={{ padding: 18, borderWidth: 1, borderColor: Colors.accent, borderRadius: 10, opacity: busy || disabled ? 0.5 : 1 }}><Text style={{ color: Colors.text }}>{label}</Text></Pressable>;
  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: Colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 32, paddingTop: 70, gap: 20, maxWidth: 600, width: '100%', alignSelf: 'center' }}>
    {button('Back', () => { if (sentTo) { setSentTo(''); setPin(''); setMessage(''); } else if (router.canGoBack()) router.back(); else router.replace('/'); })}
    <Text style={{ color: Colors.text, fontSize: 28, fontWeight: '700' }}>Phone verification</Text>
    <Text style={{ color: Colors.textSecondary }}>Sign in or create an individual account using an SMS code. For a dealer account, register using email and complete the NIN identity check. Using a different phone from an existing email account may create a separate account.</Text>
    {!sentTo ? <TextInput accessibilityLabel="Mobile number" value={phone} onChangeText={setPhone} placeholder="08012345678" placeholderTextColor={Colors.textSecondary} keyboardType="phone-pad" autoComplete="tel" style={{ color: Colors.text, padding: 18, borderWidth: 1, borderColor: Colors.textSecondary }} /> : <><Text style={{ color: Colors.text }}>Code sent to {sentTo}</Text><TextInput accessibilityLabel="SMS verification code" value={pin} onChangeText={setPin} keyboardType="number-pad" autoComplete="sms-otp" maxLength={6} style={{ color: Colors.text, padding: 18, borderWidth: 1, borderColor: Colors.textSecondary }} /></>}
    {message ? <Text accessibilityLiveRegion="polite" style={{ color: Colors.text }}>{message}</Text> : null}
    {busy ? <ActivityIndicator /> : null}
    {sentTo ? button('Verify and continue', () => void verify()) : null}
    {button(sentTo ? cooldown ? `Resend in ${cooldown}s` : 'Resend SMS code' : 'Send SMS code', () => void send(), cooldown > 0)}
    {button('Use email instead', () => router.replace('/auth'))}
  </ScrollView></KeyboardAvoidingView>;
}
