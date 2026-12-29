// i18n.js — Lightweight VI/EN localization for PreservesPitch YT popup

(function () {
  'use strict';

  const DICT = {
    vi: {
      appName: 'Cassette Pitch',
      statusConnected: 'YouTube đã kết nối',
      statusMusic: 'YouTube Music',
      statusNoTab: 'Toàn cục · chưa mở YouTube',
      statusNoVideo: 'Chưa thấy video đang phát trên tab này',
      cassetteTitle: 'Hiệu ứng cassette',
      cassetteOn: 'Bật · Pitch đổi theo tốc độ',
      cassetteOff: 'Tắt · Giữ nguyên cao độ gốc',
      cassetteAria: 'Bật hoặc tắt hiệu ứng cassette',
      speedLabel: 'Tốc độ phát',
      pitchLabel: 'Lệch cao độ',
      pitchLocked: 'Khóa',
      pitchUnit: 'st',
      sectionSpeed: 'Tốc độ & cao độ',
      sliderAria: 'Điều chỉnh tốc độ phát từ 0.25 đến 3.0',
      resetSpeed: 'Đặt lại 1×',
      nudgeDownAria: 'Giảm tốc độ 0.05',
      nudgeUpAria: 'Tăng tốc độ 0.05',
      sectionOptions: 'Tùy chọn',
      menuToggleTitle: 'Nút trong menu tốc độ',
      menuToggleDesc: 'Hiện công tắc ở Cài đặt → Tốc độ phát',
      menuToggleAria: 'Hiện nút Cassette Pitch trong menu tốc độ phát YouTube',
      shortcutTitle: 'Phím tắt nhanh',
      shortcutDesc: 'Bật/tắt từ bất kỳ tab nào',
      shortcutActionAria: 'Mở trang chỉnh phím tắt Chrome',
      footerLocal: 'v2.0 · Chỉ lưu cục bộ',
      footerSponsor: 'Ủng hộ',
      footerSponsorTitle: 'Ủng hộ tác giả qua GitHub Sponsors',
      footerGithub: 'GitHub',
      langSwitchTitle: 'Đổi ngôn ngữ (VI / EN)',
      themeTitles: {
        auto: 'Giao diện: Tự động (nhấn để đổi)',
        light: 'Giao diện: Sáng (nhấn để đổi)',
        dark: 'Giao diện: Tối (nhấn để đổi)',
      },
      presetGroupAria: 'Chọn nhanh tốc độ phát',
      noVideoHint: 'Mở một video YouTube để điều chỉnh tốc độ trực tiếp.',
    },
    en: {
      appName: 'Cassette Pitch',
      statusConnected: 'Connected to YouTube',
      statusMusic: 'YouTube Music',
      statusNoTab: 'Global · open YouTube for speed',
      statusNoVideo: 'No active video found on this tab',
      cassetteTitle: 'Cassette effect',
      cassetteOn: 'On · Pitch shifts with speed',
      cassetteOff: 'Off · Original pitch locked',
      cassetteAria: 'Toggle cassette pitch effect',
      speedLabel: 'Speed',
      pitchLabel: 'Pitch shift',
      pitchLocked: 'Locked',
      pitchUnit: 'st',
      sectionSpeed: 'Speed & pitch',
      sliderAria: 'Adjust playback speed from 0.25 to 3.0',
      resetSpeed: 'Reset 1×',
      nudgeDownAria: 'Decrease speed by 0.05',
      nudgeUpAria: 'Increase speed by 0.05',
      sectionOptions: 'Options',
      menuToggleTitle: 'Playback speed menu',
      menuToggleDesc: 'Show switch in YouTube Settings → Speed',
      menuToggleAria: 'Show Cassette Pitch toggle inside YouTube playback speed menu',
      shortcutTitle: 'Keyboard shortcut',
      shortcutDesc: 'Toggle from any browser tab',
      shortcutActionAria: 'Open Chrome keyboard shortcuts',
      footerLocal: 'v2.0 · Local only',
      footerSponsor: 'Sponsor',
      footerSponsorTitle: 'Support development on GitHub Sponsors',
      footerGithub: 'GitHub',
      langSwitchTitle: 'Switch language (EN / VI)',
      themeTitles: {
        auto: 'Theme: Auto (click to cycle)',
        light: 'Theme: Light (click to cycle)',
        dark: 'Theme: Dark (click to cycle)',
      },
      presetGroupAria: 'Playback speed presets',
      noVideoHint: 'Open a YouTube video to adjust playback speed live.',
    },
  };

  function resolveLang(pref) {
    if (pref === 'vi' || pref === 'en') return pref;
    const nav = (navigator.language || 'en').toLowerCase();
    return nav.startsWith('vi') ? 'vi' : 'en';
  }

  function formatSemitones(rate, enabled, t) {
    if (!enabled) {
      return { value: t.pitchLocked, muted: true };
    }
    const safeRate = Math.max(0.25, Number(rate) || 1);
    const semi = 12 * Math.log2(safeRate);
    if (Math.abs(semi) < 0.005) {
      return { value: `0.00 ${t.pitchUnit}`, muted: false };
    }
    const sign = semi > 0 ? '+' : '−';
    return { value: `${sign}${Math.abs(semi).toFixed(2)} ${t.pitchUnit}`, muted: false };
  }

  window.PPYT_I18N = { DICT, resolveLang, formatSemitones };
})();
