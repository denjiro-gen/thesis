// PondGuard AI - Language Context
// English / Filipino (Tagalog) bilingual support persisted via AsyncStorage
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type AppLanguage = 'en' | 'tl';
const LANG_KEY = 'pg:language';

type InsightFn = { title: string; message: string; action: string };

const buildEn = () => ({
  home: 'Home', ponds: 'Ponds', devices: 'Sensors', alerts: 'Alerts', history: 'History',
  settings: 'Settings', logout: 'Logout', save: 'Save', cancel: 'Cancel',
  close: 'Close', confirm: 'Confirm', back: 'Back', refresh: 'Refresh',
  loading: 'Loading...', noData: 'No data yet.',
  welcome: 'Welcome to PondGuard AI', login: 'Log In', register: 'Create Account',
  username: 'Username', password: 'Password', fullName: 'Full Name',
  loginSuccess: 'Logged in successfully.', logoutConfirm: 'Are you sure you want to log out?',
  greeting: (name: string) => `Hello, ${name}!`,
  selectPond: 'Select a pond', noPondsYet: 'No ponds added yet.',
  addFirstPond: 'Add Your First Pond', latestReading: 'Latest Reading',
  noReadingYet: 'No sensor data yet.',
  addPond: 'Add Pond', pondName: 'Pond Name', species: 'Species',
  pondType: 'Pond Type', noPonds: 'No ponds found.', pondCreated: 'Pond added successfully!',
  noSensorYet: 'No Sensor Connected Yet',
  noSensorDesc: 'Scan your sensor QR code or enter the Device ID to start monitoring.',
  scanQR: 'Scan QR Code', addSensor: 'Add Sensor',
  sensorOnline: 'Online', sensorOffline: 'Offline', awaitingSetup: 'Awaiting Setup',
  linkSensor: 'Link Sensor', changeSensor: 'Change',
  waitingForReadings: 'Waiting for first reading...',
  liveMonitoring: 'Live Monitoring', noSensorLinked: 'No Sensor Connected',
  waitingForSensor: 'Waiting for Sensor...', lastUpdated: 'Last updated:',
  allNormal: 'All Systems Normal', attentionNeeded: 'Attention Needed',
  criticalHazard: 'Critical Hazard', ph: 'pH Level',
  dissolvedO2: 'Dissolved O2', ammonia: 'Ammonia',
  language: 'Language', langEn: 'English', langTl: 'Filipino (Tagalog)',
  insight: {
    noPond: { title: 'No Pond Selected', message: 'Choose a pond so Aqua can monitor your water.', action: 'Select a pond from the list.' } as InsightFn,
    noDevice: { title: 'No Sensor Linked', message: 'This pond does not have a sensor yet.', action: 'Scan the QR code on your sensor to link it.' } as InsightFn,
    waitingReading: { title: 'Waiting for First Reading', message: 'The sensor is connected but has not sent data yet. Please wait.', action: 'Make sure your sensor is turned on and connected to Wi-Fi.' } as InsightFn,
    stale: (m: number, t: string): InsightFn => ({ title: 'No Recent Data', message: `No new readings for ${m} minutes. Last at ${t}.`, action: 'Check if your sensor is still powered on and connected.' }),
    offline: { title: 'Sensor Offline', message: 'Your pond sensor is not sending readings right now.', action: 'Check if the sensor power and solar panel are on.' } as InsightFn,
    criticalHypoxia: (v: number, _t: number, sp: string): InsightFn => ({ title: 'Emergency! Very Low Oxygen', message: `Oxygen is only ${v.toFixed(1)} mg/L. Your ${sp} may start suffocating.`, action: 'Turn on all aerators immediately. Do not wait.' }),
    criticalPhLow: (v: number, sp: string): InsightFn => ({ title: 'Danger! Water is Too Acidic', message: `pH is ${v.toFixed(2)}. The water is very acidic and can be deadly for your ${sp}.`, action: 'Add lime (apog) to raise the pH. Check probe calibration first.' }),
    criticalPhHigh: (v: number, sp: string): InsightFn => ({ title: 'Danger! Water is Too Alkaline', message: `pH is ${v.toFixed(2)}. The water is too alkaline and can harm your ${sp}.`, action: 'Stop adding lime. Increase water exchange if possible.' }),
    criticalAmmonia: (v: number, sp: string): InsightFn => ({ title: 'Danger! Ammonia Too High', message: `Ammonia is ${v.toFixed(2)} mg/L. This is toxic and can kill your ${sp} quickly.`, action: 'Stop feeding now. Add fresh water and turn on all aerators.' }),
    warnDO: (v: number, sp: string): InsightFn => ({ title: 'Low Oxygen - Act Soon', message: `Oxygen is ${v.toFixed(1)} mg/L, lower than ideal for your ${sp}. They may become stressed.`, action: 'Turn on your aerators. Check that equipment is working.' }),
    warnPhLow: (v: number, sp: string): InsightFn => ({ title: 'Water is Slightly Acidic', message: `pH is ${v.toFixed(2)}, below the safe range (6.5 - 8.5) for ${sp}.`, action: 'Add a small amount of lime (apog) if it drops further.' }),
    warnPhHigh: (v: number, sp: string): InsightFn => ({ title: 'Water is Slightly Alkaline', message: `pH is ${v.toFixed(2)}, slightly above the safe range for ${sp}.`, action: 'Avoid adding lime today. Watch the pH in the evening.' }),
    warnAmmonia: (v: number, sp: string): InsightFn => ({ title: 'Toxic Ammonia is Rising', message: `Toxic un-ionized ammonia is ${v.toFixed(3)} mg/L, climbing near warning limit for ${sp}. Often caused by overfeeding or waste.`, action: 'Reduce feeding today. Increase aeration and consider a partial water change.' }),
    good: (d: number, p: number, n: number, sp: string): InsightFn => ({ title: 'Water is Healthy & Safe', message: `All water parameters are balanced for your ${sp}. Oxygen: ${d.toFixed(1)} mg/L, pH: ${p.toFixed(1)} (Optimal), Ammonia: ${n.toFixed(3)} mg/L (Safe).`, action: 'Keep up your regular monitoring and feeding schedule.' }),
  },
});

const buildTl = () => ({
  home: 'Tahanan', ponds: 'Pisig', devices: 'Mga Sensor', alerts: 'Mga Babala', history: 'Kasaysayan',
  settings: 'Mga Setting', logout: 'Mag-logout', save: 'I-save', cancel: 'Kanselahin',
  close: 'Isara', confirm: 'Kumpirmahin', back: 'Bumalik', refresh: 'I-refresh',
  loading: 'Naglo-load...', noData: 'Wala pang datos.',
  welcome: 'Maligayang Pagdating sa PondGuard AI', login: 'Mag-login',
  register: 'Gumawa ng Account', username: 'Username', password: 'Password',
  fullName: 'Buong Pangalan', loginSuccess: 'Matagumpay na naka-login.',
  logoutConfirm: 'Sigurado ka bang gusto mong mag-logout?',
  greeting: (name: string) => `Kumusta, ${name}!`,
  selectPond: 'Pumili ng pisig', noPondsYet: 'Wala pang naidagdag na pisig.',
  addFirstPond: 'Magdagdag ng Iyong Unang Pisig', latestReading: 'Pinakabagong Pagbabasa',
  noReadingYet: 'Wala pang datos mula sa sensor.',
  addPond: 'Magdagdag ng Pisig', pondName: 'Pangalan ng Pisig', species: 'Uri ng Isda',
  pondType: 'Uri ng Pisig', noPonds: 'Walang nahanap na pisig.',
  pondCreated: 'Matagumpay na naidagdag ang pisig!',
  noSensorYet: 'Walang Sensor na Nakakonekta',
  noSensorDesc: 'I-scan ang QR code ng sensor o ilagay ang Device ID para simulan ang pagmamasid.',
  scanQR: 'I-scan ang QR Code', addSensor: 'Magdagdag ng Sensor',
  sensorOnline: 'Online', sensorOffline: 'Offline', awaitingSetup: 'Naghihintay ng Setup',
  linkSensor: 'I-link ang Sensor', changeSensor: 'Palitan',
  waitingForReadings: 'Naghihintay ng unang pagbabasa...',
  liveMonitoring: 'Live na Pagmamasid', noSensorLinked: 'Walang Sensor na Nakakonekta',
  waitingForSensor: 'Naghihintay sa Sensor...', lastUpdated: 'Huling na-update:',
  allNormal: 'Lahat ay Normal', attentionNeeded: 'Kailangan ng Pansin',
  criticalHazard: 'Mapanganib na Sitwasyon', ph: 'pH Level',
  dissolvedO2: 'Dissolved O2', ammonia: 'Ammonia',
  language: 'Wika', langEn: 'Ingles (English)', langTl: 'Filipino (Tagalog)',
  insight: {
    noPond: { title: 'Walang Pisig na Napili', message: 'Pumili muna ng pisig para masubaybayan ni Aqua ang kalidad ng tubig.', action: 'Pumili ng pisig mula sa listahan.' } as InsightFn,
    noDevice: { title: 'Walang Sensor na Nakakonekta', message: 'Ang pisig na ito ay wala pang sensor.', action: 'I-scan ang QR code ng sensor device para i-link ito.' } as InsightFn,
    waitingReading: { title: 'Naghihintay ng Unang Pagbabasa', message: 'Nakakonekta na ang sensor pero wala pang naipadala na datos.', action: 'Siguraduhing naka-on ang sensor at nakakonekta sa Wi-Fi.' } as InsightFn,
    stale: (m: number, t: string): InsightFn => ({ title: 'Walang Bagong Datos', message: `Wala pang bagong pagbabasa sa loob ng ${m} minuto. Huling naitala ng ${t}.`, action: 'Tingnan kung naka-on pa ang sensor at nakakonekta sa network.' }),
    offline: { title: 'Sensor ay Offline', message: 'Hindi nagpapadala ng mga pagbabasa ang sensor ngayon.', action: 'Tingnan kung naka-on ang solar panel at baterya ng sensor.' } as InsightFn,
    criticalHypoxia: (v: number, _t: number, sp: string): InsightFn => ({ title: 'Emergency! Napakababa ng Oxygen', message: `Ang oxygen ay ${v.toFixed(1)} mg/L lang. Ang iyong ${sp} ay maaaring mabulunan.`, action: 'Buksan agad ang lahat ng aerator. Huwag nang mag-antay pa.' }),
    criticalPhLow: (v: number, sp: string): InsightFn => ({ title: 'Panganib! Napaka-acidic ng Tubig', message: `Ang pH ay ${v.toFixed(2)}. Napaka-asim ng tubig at mapanganib para sa iyong ${sp}.`, action: 'Magdagdag ng apog para itaas ang pH.' }),
    criticalPhHigh: (v: number, sp: string): InsightFn => ({ title: 'Panganib! Masyadong Alkaline ang Tubig', message: `Ang pH ay ${v.toFixed(2)}. Masyadong alkaline ang tubig at maaaring makapinsala sa iyong ${sp}.`, action: 'Huwag nang magdagdag ng apog. Palitan ng tubig kung posible.' }),
    criticalAmmonia: (v: number, sp: string): InsightFn => ({ title: 'Panganib! Napataas ng Ammonia', message: `Ang ammonia ay ${v.toFixed(2)} mg/L. Nakakalason ito at maaaring pumatay ng iyong ${sp} nang mabilis.`, action: 'Itigil na ang pagpapakain. Magdagdag ng sariwang tubig at buksan ang lahat ng aerator.' }),
    warnDO: (v: number, sp: string): InsightFn => ({ title: 'Mababang Oxygen - Kumilos Na', message: `Ang oxygen ay ${v.toFixed(1)} mg/L, mas mababa sa ideal para sa iyong ${sp}.`, action: 'I-on ang mga aerator. Tingnan kung gumagana ang mga kagamitan.' }),
    warnPhLow: (v: number, sp: string): InsightFn => ({ title: 'Medyo Maasim ang Tubig', message: `Ang pH ay ${v.toFixed(2)}, mas mababa sa ligtas na hanay (6.5 - 8.5) para sa ${sp}.`, action: 'Magdagdag ng kaunting apog kung patuloy na bababa.' }),
    warnPhHigh: (v: number, sp: string): InsightFn => ({ title: 'Medyo Alkaline ang Tubig', message: `Ang pH ay ${v.toFixed(2)}, konting mas mataas sa ligtas na hanay para sa ${sp}.`, action: 'Huwag magdagdag ng apog ngayon. Bantayan ang pH sa gabi.' }),
    warnAmmonia: (v: number, sp: string): InsightFn => ({ title: 'Tumataas ang Toxic Ammonia', message: `Ang toxic ammonia ay ${v.toFixed(3)} mg/L, papalapit sa limitasyon para sa ${sp}.`, action: 'Bawasan ang pagpapakain ngayon. Dagdagan ang aeration at palitan ang bahagi ng tubig.' }),
    good: (d: number, p: number, n: number, sp: string): InsightFn => ({ title: 'Malusog at Ligtas ang Tubig', message: `Lahat ng pagbabasa ay maganda para sa iyong ${sp}. DO: ${d.toFixed(1)} mg/L, pH: ${p.toFixed(1)} (Optimal), Ammonia: ${n.toFixed(3)} mg/L (Ligtas).`, action: 'Ipagpatuloy ang iyong regular na pagmamasid at iskedyul ng pagpapakain.' }),
  },
});

export type TranslationSet = ReturnType<typeof buildEn>;
export const TRANSLATIONS = { en: buildEn(), tl: buildTl() };

interface LanguageContextType {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: TranslationSet;
}

const LanguageContext = createContext<LanguageContextType>({
  language: 'en', setLanguage: () => { }, t: TRANSLATIONS.en,
});

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<AppLanguage>('en');

  useEffect(() => {
    AsyncStorage.getItem(LANG_KEY).then((saved) => {
      if (saved === 'en' || saved === 'tl') setLanguageState(saved as AppLanguage);
    });
  }, []);

  const setLanguage = async (lang: AppLanguage) => {
    setLanguageState(lang);
    await AsyncStorage.setItem(LANG_KEY, lang);
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t: TRANSLATIONS[language] }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
