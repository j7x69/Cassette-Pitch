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
      transposeTitle: 'Chỉnh tông nâng cao',
      transposeOn: 'Bật · Tách riêng pitch & tốc độ',
      transposeOff: 'Tắt · Không can thiệp âm thanh',
      transposeAria: 'Bật hoặc tắt bộ dịch tông nâng cao cho tab này',
      speedLabel: 'Tốc độ phát',
      pitchLabel: 'Lệch cao độ',
      pitchLocked: 'Khóa',
      pitchBypassed: 'Đang tắt',
      pitchUnit: 'st',
      sectionSpeed: 'Tốc độ & cao độ',
      sectionTranspose: 'Pitch & tốc độ',
      rowTranspose: 'Dịch tông',
      rowPitch: 'Tinh chỉnh',
      rowSpeed: 'Tốc độ',
      resetAllAria: 'Đặt lại tông, tinh chỉnh và tốc độ về mặc định',
      resetAllTitle: 'Đặt lại tất cả (0 st · 440 Hz · 100%)',
      transposeResetTitle: 'Nhấn để đặt lại 0 st',
      pitchTuneTitle: 'Nhấn để chuyển nhanh 440 Hz ↔ 432 Hz',
      speedResetTitle: 'Nhấn để đặt lại 100%',
      transposeSliderAria: 'Dịch tông từ -12 đến +12 bán cung',
      centsSliderAria: 'Tinh chỉnh cao độ từ 415 Hz đến 466 Hz',
      advSpeedSliderAria: 'Điều chỉnh tốc độ phát từ 25% đến 300%',
      transposeDownAria: 'Giảm 1 bán cung',
      transposeUpAria: 'Tăng 1 bán cung',
      centsDownAria: 'Giảm 1 Hz',
      centsUpAria: 'Tăng 1 Hz',
      advSpeedDownAria: 'Giảm tốc độ 5%',
      advSpeedUpAria: 'Tăng tốc độ 5%',
      tempoBpmLabel: 'Tempo bpm',
      tempoBpmTapping: 'Nhấn nhịp…',
      tempoBpmTitle: 'Nhấn theo nhịp để đo BPM (chuột phải để xóa)',
      sliderAria: 'Điều chỉnh tốc độ phát từ 0.25 đến 3.0',
      resetSpeed: 'Đặt lại 1×',
      nudgeDownAria: 'Giảm tốc độ 0.05',
      nudgeUpAria: 'Tăng tốc độ 0.05',
      sectionOptions: 'Tùy chọn',
      advancedTitle: 'Chế độ nâng cao',
      advancedDesc: 'Dịch tông ±12 st & tinh chỉnh Hz theo tab',
      advancedAria: 'Bật chế độ dịch tông nâng cao (Transpose)',
      menuToggleTitle: 'Nút trên trình phát',
      menuToggleDesc: 'Menu tốc độ YouTube & YT Music',
      menuToggleAria: 'Hiện nút điều khiển trên YouTube và YouTube Music',
      shortcutTitle: 'Phím tắt nhanh',
      shortcutDesc: 'Bật/tắt từ bất kỳ tab nào',
      shortcutActionAria: 'Mở trang chỉnh phím tắt Chrome',
      footerLocal: 'v2.1 · Chỉ lưu cục bộ',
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
      noVideoHint: 'Mở một video YouTube để điều chỉnh trực tiếp.',
      drmHint: 'Video được bảo vệ DRM không hỗ trợ dịch tông bằng Web Audio.',
    },
    en: {
      appName: 'Cassette Pitch',
      statusConnected: 'Connected to YouTube',
      statusMusic: 'YouTube Music',
      statusNoTab: 'Global · open YouTube for controls',
      statusNoVideo: 'No active video found on this tab',
      cassetteTitle: 'Cassette effect',
      cassetteOn: 'On · Pitch shifts with speed',
      cassetteOff: 'Off · Original pitch locked',
      cassetteAria: 'Toggle cassette pitch effect',
      transposeTitle: 'Transpose pitch',
      transposeOn: 'On · Separate pitch & speed',
      transposeOff: 'Off · Idle (original audio)',
      transposeAria: 'Toggle transpose pitch processor for this tab',
      speedLabel: 'Speed',
      pitchLabel: 'Pitch shift',
      pitchLocked: 'Locked',
      pitchBypassed: 'Off',
      pitchUnit: 'st',
      sectionSpeed: 'Speed & pitch',
      sectionTranspose: 'Pitch & speed',
      rowTranspose: 'Transpose',
      rowPitch: 'Pitch',
      rowSpeed: 'Speed',
      resetAllAria: 'Reset transpose, fine pitch, and speed',
      resetAllTitle: 'Reset all (0 st · 440 Hz · 100%)',
      transposeResetTitle: 'Click to reset to 0 st',
      pitchTuneTitle: 'Click to toggle 440 Hz ↔ 432 Hz',
      speedResetTitle: 'Click to reset to 100%',
      transposeSliderAria: 'Transpose pitch from -12 to +12 semitones',
      centsSliderAria: 'Fine tune pitch from 415 Hz to 466 Hz',
      advSpeedSliderAria: 'Adjust playback speed from 25% to 300%',
      transposeDownAria: 'Decrease by 1 semitone',
      transposeUpAria: 'Increase by 1 semitone',
      centsDownAria: 'Decrease by 1 Hz',
      centsUpAria: 'Increase by 1 Hz',
      advSpeedDownAria: 'Decrease speed by 5%',
      advSpeedUpAria: 'Increase speed by 5%',
      tempoBpmLabel: 'Tempo bpm',
      tempoBpmTapping: 'Tap…',
      tempoBpmTitle: 'Tap rhythm to measure BPM (right-click to clear)',
      sliderAria: 'Adjust playback speed from 0.25 to 3.0',
      resetSpeed: 'Reset 1×',
      nudgeDownAria: 'Decrease speed by 0.05',
      nudgeUpAria: 'Increase speed by 0.05',
      sectionOptions: 'Options',
      advancedTitle: 'Advanced mode',
      advancedDesc: 'Per-tab ±12 st transpose & Hz tuning',
      advancedAria: 'Enable advanced transpose mode',
      menuToggleTitle: 'Player controls',
      menuToggleDesc: 'YouTube Speed menu & YT Music bar',
      menuToggleAria: 'Show controls inside YouTube Speed menu and YT Music player bar',
      shortcutTitle: 'Keyboard shortcut',
      shortcutDesc: 'Toggle from any browser tab',
      shortcutActionAria: 'Open Chrome keyboard shortcuts',
      footerLocal: 'v2.1 · Local only',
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
      noVideoHint: 'Open a YouTube video to adjust playback live.',
      drmHint: 'DRM-protected videos cannot be pitch-shifted with Web Audio.',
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

  function formatPitchHz(hz) {
    const safeHz = Math.min(466, Math.max(415, Math.round(Number(hz) || 440)));
    const rawCents = safeHz === 440 ? 0 : 1200 * Math.log2(safeHz / 440);
    const rounded = Math.round(rawCents);
    const centText = rounded === 0 ? '0¢' : `${rounded > 0 ? '+' : '−'}${Math.abs(rounded)}¢`;
    return { hz: safeHz, cents: rawCents, roundedCents: rounded, centText, text: `${safeHz} Hz (${centText})` };
  }

  function formatTotalTranspose(transpose, pitchHz, enabled, t) {
    if (!enabled) {
      return { value: t.pitchBypassed, muted: true, active: false };
    }
    const fine = formatPitchHz(pitchHz).cents / 100;
    const total = (Number(transpose) || 0) + fine;
    if (Math.abs(total) < 0.005) {
      return { value: `0.00 ${t.pitchUnit}`, muted: false, active: false };
    }
    const sign = total > 0 ? '+' : '−';
    return {
      value: `${sign}${Math.abs(total).toFixed(2)} ${t.pitchUnit}`,
      muted: false,
      active: true,
    };
  }

  window.PPYT_I18N = { DICT, resolveLang, formatSemitones, formatTotalTranspose, formatPitchHz };
})();
