<template>
  <el-dialog :model-value="modelValue" @update:model-value="$emit('update:modelValue', $event)"
    :title="`Правила расчёта · ${user?.name || ''}`" width="1120px" style="max-width: 94vw" destroy-on-close class="salary-finance-dialog">
    <el-card shadow="never" class="finance-formula">
      <el-text class="finance-formula__label" type="info">Формула расчёта чистой</el-text>
      <el-text class="finance-formula__text">Сумма Свят − налог − минуты − звонки − РОП − база − брокер − бонус брокера − зарплата лидоруба</el-text>
    </el-card>
    <div class="finance-expression">
      <div class="calc-row calc-row--first">
        <template v-for="(item, index) in compactItems.slice(0, 5)" :key="item.key">
          <el-card shadow="never" class="calc-card">
            <div class="calc-card__label">{{ item.title }}</div>
            <div class="calc-card__value">{{ item.value }}</div>
          </el-card>
          <span v-if="index < 4" class="calc-op">−</span>
        </template>
      </div>
      <div class="calc-row calc-row--second">
        <template v-for="item in compactItems.slice(5)" :key="item.key">
          <span class="calc-op">−</span>
          <el-card shadow="never" class="calc-card">
            <div class="calc-card__label">{{ item.title }}</div>
            <div class="calc-card__value">{{ item.value }}</div>
          </el-card>
        </template>
        <span class="calc-op">=</span>
        <el-card shadow="never" class="calc-card calc-card--total" :class="user?.financeClear < 0 ? 'calc-card--negative' : 'calc-card--positive'">
          <div class="calc-card__label">Чистая</div>
          <div class="calc-card__value">{{ format(user?.financeClear) }} ₽</div>
        </el-card>
      </div>
    </div>
  </el-dialog>
</template>

<style scoped>
.finance-expression {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 14px;
}

.calc-row { display:grid; align-items:stretch; gap:6px; width:100%; }
.calc-row--first { grid-template-columns:minmax(0,1fr) 16px minmax(0,1fr) 16px minmax(0,1fr) 16px minmax(0,1fr) 16px minmax(0,1fr); margin-bottom:8px; }
.calc-row--second { grid-template-columns:16px minmax(0,1fr) 16px minmax(0,1fr) 16px minmax(0,1fr) 16px minmax(0,1fr) 16px minmax(0,1fr); }

.finance-formula {
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  background: var(--el-fill-color-light);
}

.finance-formula__label,
.finance-formula__text {
  display: block;
}

.finance-formula__label {
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: .04em;
  text-transform: uppercase;
}

.finance-formula__text {
  color: var(--el-text-color-primary);
  font-size: 14px;
  line-height: 1.5;
}

.calc-op {
  display:flex;
  align-items:center;
  justify-content:center;
  width:16px;
  height:16px;
  align-self:center;
  border-radius:4px;
  color:var(--el-text-color-primary);
  background:var(--el-fill-color-darker);
  font-size:12px;
  font-weight:700;
  line-height:1;
}

.calc-card {
  flex:1;
  min-width:0;
  box-sizing:border-box;
  padding:8px 12px;
  border:1px solid var(--el-border-color-lighter);
  border-radius:8px;
  background:var(--el-fill-color-light);
}

.calc-card :deep(.el-card__body) { padding:0; }
.calc-card__label { overflow:hidden; margin-bottom:4px; color:var(--el-text-color-secondary); font-size:11px; line-height:1.2; text-overflow:ellipsis; white-space:nowrap; }
.calc-card__value { overflow:hidden; color:var(--el-text-color-primary); font-size:14px; font-weight:700; line-height:1.2; font-variant-numeric:tabular-nums; text-overflow:ellipsis; white-space:nowrap; }
.calc-card--total.calc-card--negative { border:1.5px solid var(--el-color-danger-light-5); background:var(--el-color-danger-light-9); }
.calc-card--total.calc-card--negative .calc-card__value { color:var(--el-color-danger); }
.calc-card--total.calc-card--positive { border:1.5px solid var(--el-color-success-light-5); background:var(--el-color-success-light-9); }
.calc-card--total.calc-card--positive .calc-card__value { color:var(--el-color-success); }

@media (max-width: 760px) {
  .calc-row--first, .calc-row--second { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .calc-op { display:none; }
  .calc-card--total { grid-column:span 2; }
}

.salary-finance-dialog :deep(.el-dialog__header) {
  display: flex;
  align-items: center;
  min-height: 56px;
  padding: 16px 24px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.salary-finance-dialog :deep(.el-dialog__headerbtn) { top: 0; height: 56px; }
.salary-finance-dialog :deep(.el-dialog__body) { padding: 18px 24px; }
.salary-finance-dialog :deep(.el-dialog__header) { justify-content:space-between; margin-right:0; }
.salary-finance-dialog :deep(.el-dialog__headerbtn) { top:0; height:56px; }
</style>

<script>
export default {
  props: { modelValue: Boolean, user: Object },
  emits: ['update:modelValue'],
  computed: {
    compactItems() {
      const user = this.user || {}
      const holdSum = Number(user.sumHold || 0)
      const holds = Number(user.countHolds || 0)
      const minutes = Number(user.totalMinutesOnLine || 0)
      const calls = Number(user.countCalls || 0)
      return [
        { key: 'sumSvyat', title: 'Сумма Свят', value: this.format(holdSum * 0.5) + ' ₽' },
        { key: 'nalog', title: 'Налог', value: this.format(holdSum * 0.5 * 0.07) + ' ₽' },
        { key: 'minutes', title: 'Минуты', value: this.format(minutes * 1.7) + ' ₽' },
        { key: 'calls', title: 'Звонки', value: this.format(calls * 0.6) + ' ₽' },
        { key: 'rop', title: 'ЗП РОПа', value: this.format(user.ropSalary) + ' ₽' },
        { key: 'base', title: 'Базовый минус', value: this.format(user.baseMinuse) + ' ₽' },
        { key: 'commission', title: 'ЗП брокера', value: this.format(holdSum * 0.5 * 0.15) + ' ₽' },
        { key: 'brokerBonus', title: 'Бонус брокера', value: this.format(holds * 130) + ' ₽' },
        { key: 'salary', title: 'ЗП лидоруба', value: this.format(user.salary) + ' ₽' }
      ]
    }
  },
  methods: {
    format(value) { return Number.isFinite(Number(value)) ? new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(Number(value)) : 'Нет данных' }
  }
}
</script>
