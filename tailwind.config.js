// YÊU CẦU (KPI): Tailwind, chế độ tối theo class, bảng màu thương hiệu KPI-MARK:3
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // YÊU CẦU (KPI2): token màu chủ đề xanh lá, đổi một chỗ KPI2-MARK:60
                ivory: '#F0FDF4',
                ink: '#14532D',
                line: '#BBF7D0',
                night: '#052E16',
                gold: '#F59E0B',
                danger: '#DC2626',
                soon: '#EAB308',
                                // YÊU CẦU (KPI2): token theo biến CSS, tự đổi theo chế độ sáng/tối KPI2-MARK:69
                                kpi: {
                                    bg: 'var(--kpi-bg)',
                                    card: 'var(--kpi-card)',
                                    border: 'var(--kpi-border)',
                                    text: 'var(--kpi-text)',
                                    muted: 'var(--kpi-text-muted)',
                                    link: 'var(--kpi-primary-text)',
                                    btn: 'var(--kpi-btn-bg)',
                                    'btn-hover': 'var(--kpi-btn-hover)',
                                    accent: 'var(--kpi-accent)',
                                    'on-accent': 'var(--kpi-on-accent)',
                                    danger: 'var(--kpi-danger)',
                                    warn: 'var(--kpi-warn)',
                                    'on-warn': 'var(--kpi-on-warn)'
                                },
        brand: {
          50: '#F0FDF4',
          100: '#DCFCE7',
          200: '#BBF7D0',
          500: '#16A34A',
          700: '#15803D',
          900: '#14532D',
                    DEFAULT: '#16A34A',
                    hover: '#15803D'
        }
      },
      minHeight: { touch: '44px' },
      minWidth: { touch: '44px' }
    }
  },
  plugins: [
      // YÊU CẦU (KPI2): cỡ chữ gốc lớn hơn từ 1024px, điện thoại giữ 16px KPI2-MARK:61
      ({ addBase }) =>
        addBase({
          html: { fontSize: '16px' },
          '@media (min-width: 1024px)': { html: { fontSize: '17.5px' } }
        })
    ]
};
