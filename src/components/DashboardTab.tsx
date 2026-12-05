import React, { useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  Modal,
  TextInput,
  useWindowDimensions,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LogEntry, Food, Meal, UserSettings, MealType } from '../types';
import { CalorieRadialGauge, MacroCard } from './SvgGauges';
import { Colors, Shadows } from '../theme';
import { todayKey } from '../db';

interface DashboardTabProps {
  date: string;
  logs: LogEntry[];
  waterTotal: number;
  targets: UserSettings;
  foods: Food[];
  meals: Meal[];
  onChangeDate: (delta: number) => void;
  onSetDate: (date: string) => void;
  onAddFoodLog: (food: Food, quantity: number, mealType: MealType) => Promise<void>;
  onAddMealLog: (meal: Meal, mealType: MealType) => Promise<void>;
  onUpdateLogQty: (
    id: number,
    quantity: number,
    proteinPerUnit: number,
    caloriesPerUnit: number,
    carbsPerUnit: number,
    fatPerUnit: number
  ) => Promise<void>;
  onDeleteLog: (id: number) => Promise<void>;
  onOpenProfile: () => void;
  onTriggerCelebrationTest: () => void;
}

const MEAL_SLOTS: { id: MealType; title: string; recCalories: string; icon: any }[] = [
  { id: 'breakfast', title: 'Breakfast', recCalories: '350 - 550 kcal', icon: 'sunny-outline' },
  { id: 'lunch', title: 'Lunch', recCalories: '550 - 750 kcal', icon: 'restaurant-outline' },
  { id: 'dinner', title: 'Dinner', recCalories: '500 - 700 kcal', icon: 'moon-outline' },
  { id: 'snack', title: 'Snacks & Shake', recCalories: '200 - 350 kcal', icon: 'cafe-outline' },
];

export const DashboardTab: React.FC<DashboardTabProps> = ({
  date,
  logs,
  waterTotal,
  targets,
  foods,
  meals,
  onChangeDate,
  onSetDate,
  onAddFoodLog,
  onAddMealLog,
  onUpdateLogQty,
  onDeleteLog,
  onOpenProfile,
  onTriggerCelebrationTest,
}) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  // Calorie gauge sized responsively so it doesn't crowd vertical or horizontal space
  const gaugeSize = Math.min(235, Math.max(185, Math.round(windowWidth - 110)));

  const isToday = date === todayKey();
  const [activeSlotForAdd, setActiveSlotForAdd] = useState<MealType | null>(null);
  const [modalSearch, setModalSearch] = useState('');

  // Quantity editing modal
  const [editingLog, setEditingLog] = useState<LogEntry | null>(null);
  const [editQtyValue, setEditQtyValue] = useState('1');

  // Expand / collapse state for meal categories
  const [collapsedSlots, setCollapsedSlots] = useState<Record<MealType, boolean>>({
    breakfast: false,
    lunch: false,
    dinner: false,
    snack: false,
  });

  const toggleSlotCollapse = (slotId: MealType) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setCollapsedSlots(prev => ({
      ...prev,
      [slotId]: !prev[slotId],
    }));
  };

  // Monthly Calendar Popup State
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarViewDate, setCalendarViewDate] = useState(() => new Date(`${date}T12:00:00`));
  const [calendarAnchorY, setCalendarAnchorY] = useState(120);
  const dateBarRef = useRef<any>(null);

  const openCalendar = () => {
    setCalendarViewDate(new Date(`${date}T12:00:00`));
    if (dateBarRef.current && typeof dateBarRef.current.measureInWindow === 'function') {
      dateBarRef.current.measureInWindow((x: number, y: number, width: number, height: number) => {
        if (y > 0) {
          const targetY = Math.max(70, Math.min(y + height + 6, 210));
          setCalendarAnchorY(targetY);
        }
        setCalendarOpen(true);
      });
    } else {
      setCalendarOpen(true);
    }
  };

  const changeCalendarMonth = (delta: number) => {
    setCalendarViewDate(prev => {
      const next = new Date(prev);
      next.setMonth(next.getMonth() + delta);
      return next;
    });
  };

  const currentMonthYearStr = calendarViewDate.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const calYear = calendarViewDate.getFullYear();
  const calMonth = calendarViewDate.getMonth();
  const firstDayOfWeek = new Date(calYear, calMonth, 1).getDay();
  const daysInCurrentMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const daysInPreviousMonth = new Date(calYear, calMonth, 0).getDate();

  const calendarDays = useMemo(() => {
    const days: { day: number; dateStr: string; isCurrentMonth: boolean }[] = [];

    // Trailing days of previous month
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const d = daysInPreviousMonth - i;
      const prevM = calMonth === 0 ? 11 : calMonth - 1;
      const prevY = calMonth === 0 ? calYear - 1 : calYear;
      const dateStr = `${prevY}-${String(prevM + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      days.push({ day: d, dateStr, isCurrentMonth: false });
    }

    // Days of current month
    for (let d = 1; d <= daysInCurrentMonth; d++) {
      const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      days.push({ day: d, dateStr, isCurrentMonth: true });
    }

    // Leading days of next month to complete the row
    const remainder = (7 - (days.length % 7)) % 7;
    for (let d = 1; d <= remainder; d++) {
      const nextM = calMonth === 11 ? 0 : calMonth + 1;
      const nextY = calMonth === 11 ? calYear + 1 : calYear;
      const dateStr = `${nextY}-${String(nextM + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      days.push({ day: d, dateStr, isCurrentMonth: false });
    }

    return days;
  }, [calYear, calMonth, firstDayOfWeek, daysInCurrentMonth, daysInPreviousMonth]);

  // Compute daily totals
  const totals = logs.reduce(
    (acc, l) => ({
      protein: acc.protein + l.protein,
      calories: acc.calories + l.calories,
      carbs: acc.carbs + (l.carbs || 0),
      fat: acc.fat + (l.fat || 0),
    }),
    { protein: 0, calories: 0, carbs: 0, fat: 0 }
  );

  const openAddForSlot = (slot: MealType) => {
    setActiveSlotForAdd(slot);
    setModalSearch('');
  };

  const handleSelectFood = async (food: Food) => {
    if (!activeSlotForAdd) return;
    await onAddFoodLog(food, 1, activeSlotForAdd);
    setActiveSlotForAdd(null);
  };

  const handleSelectMeal = async (meal: Meal) => {
    if (!activeSlotForAdd) return;
    await onAddMealLog(meal, activeSlotForAdd);
    setActiveSlotForAdd(null);
  };

  const openEditQty = (log: LogEntry) => {
    setEditingLog(log);
    setEditQtyValue(String(log.quantity));
  };

  const handleSaveQty = async () => {
    if (!editingLog) return;
    const q = parseFloat(editQtyValue);
    if (isNaN(q) || q <= 0) {
      Alert.alert('Invalid quantity', 'Please enter a positive quantity.');
      return;
    }

    const baseQty = Math.max(0.001, editingLog.quantity);
    const pPerUnit = editingLog.protein / baseQty;
    const cPerUnit = editingLog.calories / baseQty;
    const carbPerUnit = (editingLog.carbs || 0) / baseQty;
    const fatPerUnit = (editingLog.fat || 0) / baseQty;

    await onUpdateLogQty(editingLog.id, q, pPerUnit, cPerUnit, carbPerUnit, fatPerUnit);
    setEditingLog(null);
  };

  const confirmDeleteEntry = (log: LogEntry) => {
    Alert.alert(
      'Remove Food Entry?',
      `Remove "${log.name}" from today's log?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            await onDeleteLog(log.id);
          },
        },
      ]
    );
  };

  const dateObj = new Date(`${date}T12:00:00`);
  const dateFormatted = isToday
    ? 'Today'
    : dateObj.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { paddingBottom: 95 + Math.max(insets.bottom, 10) }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Bar matching Page 1 */}
      <View style={styles.topBar}>
        <Pressable
          style={styles.userProfileBtn}
          onPress={onOpenProfile}
          accessibilityLabel="Open user profile and goals"
        >
          <View style={styles.avatarCircle}>
            <Ionicons name="person" size={17} color="#FFFFFF" />
          </View>
          <View style={styles.profileTextWrap}>
            <Text style={styles.helloText} numberOfLines={1} ellipsizeMode="tail">
              Hello, {targets.userName || 'Champion'}
            </Text>
            <Text style={styles.streakSub} numberOfLines={1}>
              🔥 {targets.streakCount || 1} day streak
            </Text>
          </View>
        </Pressable>

        <View style={styles.topActions}>
          <Pressable
            style={styles.celebrationTestBtn}
            onPress={onTriggerCelebrationTest}
            hitSlop={8}
            accessibilityLabel="Test celebration animation"
          >
            <Ionicons name="sparkles" size={15} color="#F59E0B" />
          </Pressable>

          <Pressable
            style={styles.calendarPill}
            onPress={() => (isToday ? null : onSetDate(todayKey()))}
            hitSlop={6}
            accessibilityLabel="Jump to today"
          >
            <Ionicons name="calendar-outline" size={13} color={Colors.primary} />
            <Text style={styles.calendarPillText} numberOfLines={1} ellipsizeMode="tail">
              {dateFormatted}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Date Navigator Bar with ref for anchoring the calendar */}
      <View
        ref={dateBarRef}
        style={styles.dateNavigator}
        collapsable={false}
      >
        <Pressable
          style={styles.dateNavBtn}
          onPress={() => onChangeDate(-1)}
          hitSlop={6}
          accessibilityLabel="Previous day"
        >
          <Ionicons name="chevron-back" size={18} color={Colors.ink} />
        </Pressable>

        <Pressable
          style={styles.dateNavCenter}
          onPress={openCalendar}
          hitSlop={6}
          accessibilityLabel="Open monthly calendar popup"
        >
          <Text style={styles.dateNavText} numberOfLines={1} ellipsizeMode="tail">
            {dateObj.toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </Text>
        </Pressable>

        <Pressable
          style={[styles.dateNavBtn, isToday && { opacity: 0.3 }]}
          onPress={() => onChangeDate(1)}
          disabled={isToday}
          hitSlop={6}
          accessibilityLabel="Next day"
        >
          <Ionicons name="chevron-forward" size={18} color={Colors.ink} />
        </Pressable>
      </View>

      {/* Main Energy / Calorie Gauge Card (Page 1 reference) */}
      <View style={styles.gaugeCard}>
        <View style={styles.gaugeHeader}>
          <View style={styles.gaugeHeaderLeft}>
            <Text style={styles.gaugeTitle} numberOfLines={1}>Calorie & Protein Summary</Text>
            <Text style={styles.gaugeSub} numberOfLines={1}>Goal: {targets.calorieTarget} kcal</Text>
          </View>

          <Pressable
            style={styles.gaugeSettingsBtn}
            onPress={onOpenProfile}
            hitSlop={8}
            accessibilityLabel="Adjust calorie and macro goals"
          >
            <Ionicons name="settings-outline" size={17} color={Colors.primaryDark} />
          </Pressable>
        </View>

        <CalorieRadialGauge
          consumed={totals.calories}
          target={targets.calorieTarget}
          size={gaugeSize}
          mode="calories"
        />

        {/* 3 Macro indicator cards row */}
        <View style={styles.macrosRow}>
          <MacroCard
            label="Carbs"
            consumed={totals.carbs}
            target={targets.carbsTarget}
            color={Colors.carbs}
            lightColor={Colors.carbsLight}
          />
          <MacroCard
            label="Protein"
            consumed={totals.protein}
            target={targets.proteinTarget}
            color={Colors.protein}
            lightColor={Colors.proteinLight}
          />
          <MacroCard
            label="Fat"
            consumed={totals.fat}
            target={targets.fatTarget}
            color={Colors.fat}
            lightColor={Colors.fatLight}
          />
        </View>
      </View>

      {/* Quick Hydration Glance */}
      <View style={styles.waterGlance}>
        <View style={styles.waterGlanceLeft}>
          <View style={styles.waterDropIcon}>
            <Ionicons name="water" size={18} color="#0284C7" />
          </View>
          <View>
            <Text style={styles.waterGlanceTitle}>Daily Hydration</Text>
            <Text style={styles.waterGlanceSub}>
              {waterTotal} of {targets.waterTarget} ml completed ({Math.round((waterTotal / targets.waterTarget) * 100)}%)
            </Text>
          </View>
        </View>
        <View style={styles.waterBarBg}>
          <View
            style={[
              styles.waterBarFill,
              { width: `${Math.min(100, Math.round((waterTotal / targets.waterTarget) * 100))}%` },
            ]}
          />
        </View>
      </View>

      {/* Today's Meal Plan Section (Matching Page 1 & Page 6) */}
      <View style={styles.mealPlanSection}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Today's Meal Plan</Text>
          <Text style={styles.sectionSub}>{logs.length} logged items</Text>
        </View>

        {MEAL_SLOTS.map(slot => {
          const slotLogs = logs.filter(l => (l.mealType || 'breakfast') === slot.id);
          const slotProtein = slotLogs.reduce((s, l) => s + l.protein, 0);
          const slotCalories = slotLogs.reduce((s, l) => s + l.calories, 0);

          const isCollapsed = collapsedSlots[slot.id];

          return (
            <View key={slot.id} style={styles.slotCard}>
              {/* Slot Header - Clicking toggles expand/collapse */}
              <View style={styles.slotHeader}>
                <Pressable
                  style={[styles.slotHeaderLeft, { flex: 1, minWidth: 0, marginRight: 8 }]}
                  onPress={() => toggleSlotCollapse(slot.id)}
                  hitSlop={4}
                  accessibilityLabel={`Toggle ${slot.title} meal items`}
                >
                  <View style={styles.slotIconWrap}>
                    <Ionicons name={slot.icon} size={18} color={Colors.primaryDark} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.slotTitle} numberOfLines={1}>{slot.title}</Text>
                    <Text style={styles.slotSub} numberOfLines={1}>
                      {slotLogs.length > 0
                        ? `${Math.round(slotProtein * 10) / 10}g protein · ${Math.round(slotCalories)} kcal`
                        : `Recommended ${slot.recCalories}`}
                    </Text>
                  </View>
                </Pressable>

                <Pressable
                  style={styles.addSlotItemBtn}
                  onPress={() => openAddForSlot(slot.id)}
                  hitSlop={6}
                >
                  <Ionicons name="add" size={18} color={Colors.primary} />
                </Pressable>
              </View>

              {/* Logged Foods for this slot - Animated expand/collapse */}
              {!isCollapsed && slotLogs.length > 0 && (
                <View style={styles.slotItemsList}>
                  {slotLogs.map(item => (
                    <View key={item.id} style={styles.slotItemRow}>
                      <View style={styles.itemBullet} />

                      <Pressable
                        style={{ flex: 1, minWidth: 0 }}
                        onPress={() => openEditQty(item)}
                      >
                        <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                        <Text style={styles.itemServing} numberOfLines={1}>
                          {item.quantity} × {item.serving} ·{' '}
                          <Text style={styles.itemNutrition}>
                            {Math.round(item.protein * 10) / 10}g protein · {Math.round(item.calories)} kcal
                          </Text>
                        </Text>
                      </Pressable>

                      <View style={styles.itemActions}>
                        <Pressable
                          style={styles.editBtn}
                          onPress={() => openEditQty(item)}
                          hitSlop={6}
                        >
                          <Ionicons name="create-outline" size={16} color={Colors.muted} />
                        </Pressable>
                        <Pressable
                          style={styles.deleteBtn}
                          onPress={() => confirmDeleteEntry(item)}
                          hitSlop={6}
                        >
                          <Ionicons name="close-circle-outline" size={18} color="#94A3B8" />
                        </Pressable>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </View>

      {/* Add Food / Meal Modal */}
      <Modal
        visible={!!activeSlotForAdd}
        animationType="slide"
        transparent
        onRequestClose={() => setActiveSlotForAdd(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.addModalCard}>
            <View style={styles.addModalHeader}>
              <View>
                <Text style={styles.addModalTitle}>Add to {activeSlotForAdd}</Text>
                <Text style={styles.addModalSub}>Select food or saved meal combo</Text>
              </View>
              <Pressable onPress={() => setActiveSlotForAdd(null)} style={styles.closeBtn}>
                <Ionicons name="close" size={22} color={Colors.ink} />
              </Pressable>
            </View>

            <TextInput
              value={modalSearch}
              onChangeText={setModalSearch}
              placeholder="Search foods, dal, chicken, paneer..."
              placeholderTextColor="#94A3B8"
              style={styles.modalSearchInput}
            />

            <ScrollView
              contentContainerStyle={[styles.addModalScroll, { paddingBottom: 35 + insets.bottom }]}
              keyboardShouldPersistTaps="handled"
            >
              {/* Saved Meals quick section */}
              {meals.length > 0 && !modalSearch && (
                <View style={styles.modalSection}>
                  <Text style={styles.modalSectionLabel}>Saved Combos</Text>
                  {meals.map(m => {
                    const p = m.items.reduce((s, i) => s + i.protein * i.quantity, 0);
                    const c = m.items.reduce((s, i) => s + i.calories * i.quantity, 0);
                    return (
                      <Pressable
                        key={m.id}
                        style={styles.pickerRow}
                        onPress={() => handleSelectMeal(m)}
                      >
                        <View style={styles.pickerRowIcon}>
                          <Ionicons name="fast-food" size={16} color={Colors.primary} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.pickerName}>{m.name}</Text>
                          <Text style={styles.pickerSub}>
                            {Math.round(p * 10) / 10}g protein · {Math.round(c)} kcal
                          </Text>
                        </View>
                        <Ionicons name="add-circle" size={24} color={Colors.primary} />
                      </Pressable>
                    );
                  })}
                </View>
              )}

              {/* Foods list */}
              <View style={styles.modalSection}>
                <Text style={styles.modalSectionLabel}>Food Library</Text>
                {foods
                  .filter(f => f.name.toLowerCase().includes(modalSearch.toLowerCase()))
                  .map(f => (
                    <Pressable
                      key={f.id}
                      style={styles.pickerRow}
                      onPress={() => handleSelectFood(f)}
                    >
                      <View style={[styles.pickerRowIcon, { backgroundColor: '#F0F9F3' }]}>
                        <Ionicons name="nutrition" size={16} color={Colors.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.pickerName}>{f.name}</Text>
                        <Text style={styles.pickerSub}>
                          {f.protein}g protein · {f.calories} kcal per {f.serving}
                        </Text>
                      </View>
                      <Ionicons name="add-circle" size={24} color={Colors.primary} />
                    </Pressable>
                  ))}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Adjust Quantity Modal (Polished consistent popup) */}
      <Modal
        visible={!!editingLog}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingLog(null)}
      >
        <View style={styles.popupBackdropCenter}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setEditingLog(null)} />
          <View style={styles.editQtyCard}>
            <View style={styles.popupHeader}>
              <View style={styles.popupHeaderIcon}>
                <Ionicons name="scale-outline" size={18} color={Colors.primary} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.editQtyTitle}>Adjust Serving</Text>
                <Text style={styles.editQtySub} numberOfLines={1}>
                  Serving size: {editingLog?.serving}
                </Text>
              </View>
              <Pressable onPress={() => setEditingLog(null)} hitSlop={8} style={styles.popupCloseBtn}>
                <Ionicons name="close" size={18} color={Colors.inkSecondary} />
              </Pressable>
            </View>

            {editingLog && (
              <>
                <Text style={styles.editQtyFoodName} numberOfLines={1}>{editingLog.name}</Text>

                <View style={styles.stepperWrap}>
                  <Pressable
                    style={styles.stepperBtn}
                    onPress={() => {
                      const cur = parseFloat(editQtyValue) || 1;
                      setEditQtyValue(String(Math.max(0.25, Math.round((cur - 0.25) * 100) / 100)));
                    }}
                    hitSlop={6}
                  >
                    <Ionicons name="remove" size={18} color={Colors.ink} />
                  </Pressable>

                  <TextInput
                    value={editQtyValue}
                    onChangeText={setEditQtyValue}
                    keyboardType="decimal-pad"
                    style={styles.stepperInput}
                  />

                  <Pressable
                    style={styles.stepperBtn}
                    onPress={() => {
                      const cur = parseFloat(editQtyValue) || 1;
                      setEditQtyValue(String(Math.round((cur + 0.25) * 100) / 100));
                    }}
                    hitSlop={6}
                  >
                    <Ionicons name="add" size={18} color={Colors.ink} />
                  </Pressable>
                </View>

                {/* Live calculated values */}
                <View style={styles.qtyLiveCalculated}>
                  <Text style={styles.qtyLiveCalculatedText}>
                    {Math.round(
                      (editingLog.protein / Math.max(0.001, editingLog.quantity)) *
                        (parseFloat(editQtyValue) || 1) *
                        10
                    ) / 10}g Protein ·{' '}
                    {Math.round(
                      (editingLog.calories / Math.max(0.001, editingLog.quantity)) *
                        (parseFloat(editQtyValue) || 1)
                    )} kcal
                  </Text>
                </View>

                <View style={styles.qtyModalActions}>
                  <Pressable style={styles.qtyCancelBtn} onPress={() => setEditingLog(null)}>
                    <Text style={styles.qtyCancelText}>Cancel</Text>
                  </Pressable>
                  <Pressable style={styles.qtySaveBtn} onPress={handleSaveQty}>
                    <Text style={styles.qtySaveText}>Save Quantity</Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Monthly Calendar Popup - Anchored below the Date Bar */}
      <Modal
        visible={calendarOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCalendarOpen(false)}
      >
        <View style={styles.calendarModalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setCalendarOpen(false)} />
          <View style={[styles.calendarPopupCard, { top: calendarAnchorY }]}>
            {/* Calendar Navigation Header */}
            <View style={styles.calendarHeader}>
              <Pressable
                style={styles.calNavArrow}
                onPress={() => changeCalendarMonth(-1)}
                hitSlop={8}
                accessibilityLabel="Previous month"
              >
                <Ionicons name="chevron-back" size={18} color={Colors.ink} />
              </Pressable>

              <View style={styles.calMonthTitleWrap}>
                <Text style={styles.calMonthTitle}>{currentMonthYearStr}</Text>
              </View>

              <Pressable
                style={styles.calNavArrow}
                onPress={() => changeCalendarMonth(1)}
                hitSlop={8}
                accessibilityLabel="Next month"
              >
                <Ionicons name="chevron-forward" size={18} color={Colors.ink} />
              </Pressable>
            </View>

            {/* Weekdays Row */}
            <View style={styles.weekdaysRow}>
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d, idx) => (
                <View key={idx} style={styles.weekdayCol}>
                  <Text style={styles.weekdayText}>{d}</Text>
                </View>
              ))}
            </View>

            {/* Month Days Grid */}
            <View style={styles.daysGrid}>
              {calendarDays.map((item, idx) => {
                const isSelected = item.dateStr === date;
                const isCurrentToday = item.dateStr === todayKey();

                return (
                  <View key={idx} style={styles.dayCol}>
                    <Pressable
                      style={[
                        styles.dayBtn,
                        isSelected && styles.dayBtnSelected,
                        !isSelected && isCurrentToday && styles.dayBtnToday,
                      ]}
                      onPress={() => {
                        onSetDate(item.dateStr);
                        setCalendarOpen(false);
                      }}
                      hitSlop={3}
                    >
                      <Text
                        style={[
                          styles.dayNumText,
                          !item.isCurrentMonth && styles.dayNumTextMuted,
                          isSelected && styles.dayNumTextSelected,
                          !isSelected && isCurrentToday && styles.dayNumTextToday,
                        ]}
                      >
                        {item.day}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>

            {/* Calendar Footer with Today Shortcut & Close */}
            <View style={styles.calendarFooter}>
              <Pressable
                style={styles.calTodayBtn}
                onPress={() => {
                  onSetDate(todayKey());
                  setCalendarOpen(false);
                }}
              >
                <Ionicons name="today-outline" size={13} color={Colors.primaryDark} />
                <Text style={styles.calTodayBtnText}>Go to Today</Text>
              </Pressable>

              <Pressable
                style={styles.calCloseBtn}
                onPress={() => setCalendarOpen(false)}
              >
                <Text style={styles.calCloseBtnText}>Close</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingBottom: 90,
    gap: 12,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    paddingTop: 6,
    paddingBottom: 4,
  },
  userProfileBtn: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginRight: 8,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  profileTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  helloText: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.ink,
  },
  streakSub: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FF6E2E',
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  celebrationTestBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  calendarPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E6EAE4',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 16,
    maxWidth: 115,
    flexShrink: 0,
  },
  calendarPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  dateNavigator: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#EEF2EC',
    width: '100%',
  },
  dateNavBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#F8FAF8',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  dateNavCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
    marginHorizontal: 4,
  },
  dateNavText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.ink,
    textAlign: 'center',
  },
  gaugeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: '#EEF2EC',
    ...Shadows.soft,
    alignItems: 'center',
    width: '100%',
  },
  gaugeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    marginBottom: 6,
  },
  gaugeHeaderLeft: {
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  gaugeTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.ink,
  },
  gaugeSub: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.muted,
  },
  gaugeSettingsBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F6F2',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E6EAE4',
    flexShrink: 0,
  },
  macrosRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    marginTop: 14,
  },
  waterGlance: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#EEF2EC',
    ...Shadows.soft,
    gap: 10,
  },
  waterGlanceLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  waterDropIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  waterGlanceTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.ink,
  },
  waterGlanceSub: {
    fontSize: 11,
    color: Colors.muted,
  },
  waterBarBg: {
    height: 6,
    backgroundColor: '#F0F9FF',
    borderRadius: 6,
    overflow: 'hidden',
  },
  waterBarFill: {
    height: '100%',
    backgroundColor: '#0284C7',
    borderRadius: 6,
  },
  mealPlanSection: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.ink,
  },
  sectionSub: {
    fontSize: 11,
    color: Colors.muted,
  },
  slotCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#EEF2EC',
    ...Shadows.soft,
    gap: 10,
  },
  slotHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  slotHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  slotIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  slotTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.ink,
  },
  slotSub: {
    fontSize: 11,
    color: Colors.muted,
  },
  addSlotItemBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F6F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotItemsList: {
    borderTopWidth: 1,
    borderTopColor: '#F3F6F2',
    paddingTop: 8,
    gap: 8,
  },
  slotItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  itemBullet: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: Colors.primary,
  },
  itemName: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.ink,
  },
  itemServing: {
    fontSize: 11,
    color: Colors.muted,
  },
  itemNutrition: {
    color: Colors.primaryDark,
    fontWeight: '700',
  },
  itemActions: {
    flexDirection: 'row',
    gap: 6,
  },
  editBtn: {
    padding: 4,
  },
  deleteBtn: {
    padding: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 18, 0.45)',
    justifyContent: 'flex-end',
  },
  addModalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 20,
    paddingBottom: 28,
    maxHeight: '85%',
  },
  addModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  addModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.ink,
    textTransform: 'capitalize',
  },
  addModalSub: {
    fontSize: 11,
    color: Colors.muted,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F5F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSearchInput: {
    backgroundColor: '#F8FAF8',
    borderWidth: 1,
    borderColor: '#E6EAE4',
    borderRadius: 14,
    marginHorizontal: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: Colors.ink,
    marginBottom: 10,
  },
  addModalScroll: {
    paddingHorizontal: 20,
    gap: 14,
  },
  modalSection: {
    gap: 6,
  },
  modalSectionLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.ink,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F6F2',
  },
  pickerRowIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerName: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.ink,
  },
  pickerSub: {
    fontSize: 10,
    color: Colors.muted,
  },
  popupBackdropCenter: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 18, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  popupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  popupHeaderIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  popupCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F3F5F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editQtyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    width: '100%',
    maxWidth: 360,
    borderWidth: 1,
    borderColor: '#E6EAE4',
    ...Shadows.floating,
    gap: 10,
  },
  editQtyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.ink,
    letterSpacing: -0.3,
  },
  editQtyFoodName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.primaryDark,
    marginTop: 2,
  },
  editQtyName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  editQtySub: {
    fontSize: 12,
    color: Colors.muted,
  },
  stepperWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginVertical: 10,
  },
  stepperBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F3F6F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperInput: {
    width: 76,
    height: 40,
    backgroundColor: '#F8FAF8',
    borderWidth: 1,
    borderColor: '#E6EBE4',
    borderRadius: 12,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    color: Colors.ink,
  },
  qtyLiveCalculated: {
    backgroundColor: '#F0FBF5',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 4,
  },
  qtyLiveCalculatedText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.primaryDark,
  },
  qtyModalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  qtyCancelBtn: {
    flex: 1,
    backgroundColor: '#F3F6F2',
    borderWidth: 1,
    borderColor: '#E6EBE4',
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  qtyCancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.inkSecondary,
  },
  qtySaveBtn: {
    flex: 1,
    backgroundColor: Colors.primary,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  qtySaveText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  // Calendar Popup Styles (Anchored below date bar)
  calendarModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 18, 0.45)',
  },
  calendarPopupCard: {
    position: 'absolute',
    left: 16,
    right: 16,
    maxWidth: 350,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E6EAE4',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
    ...Shadows.floating,
    gap: 8,
  },
  calendarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2EC',
  },
  calNavArrow: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#F8FAF8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calMonthTitleWrap: {
    alignItems: 'center',
  },
  calMonthTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.ink,
    letterSpacing: -0.3,
  },
  weekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  weekdayCol: {
    flex: 1,
    alignItems: 'center',
  },
  weekdayText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.muted,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCol: {
    width: '14.28%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  dayBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBtnSelected: {
    backgroundColor: Colors.primary,
  },
  dayBtnToday: {
    backgroundColor: Colors.primaryLight,
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  dayNumText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.ink,
  },
  dayNumTextMuted: {
    color: '#CBD5E1',
    fontWeight: '400',
  },
  dayNumTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  dayNumTextToday: {
    color: Colors.primaryDark,
    fontWeight: '800',
  },
  calendarFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEF2EC',
    marginTop: 2,
  },
  calTodayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: Colors.primaryLight,
  },
  calTodayBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primaryDark,
  },
  calCloseBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#F3F6F2',
  },
  calCloseBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.inkSecondary,
  },
});
