// YÊU CẦU (KPI): Tailwind, chế độ tối theo class, bảng màu thương hiệu KPI-MARK:3
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ivory: '#faf8f3',
        brand: {
          50: '#eef2fb',
          100: '#d7e0f4',
          200: '#b4c5e8',
          500: '#3b5fa7',
          700: '#234280',
          900: '#172a55'
        }
      },
      minHeight: { touch: '44px' },
      minWidth: { touch: '44px' }
    }
  },
  plugins: []
};
