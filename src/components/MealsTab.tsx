import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Modal,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Food, Meal, MealItem, MealType } from '../types';
import { Colors, Shadows } from '../theme';

interface MealsTabProps {
  meals: Meal[];
  foods: Food[];
  onSaveMeal: (id: number | undefined, name: string, items: MealItem[]) => Promise<void>;
  onDeleteMeal: (id: number) => Promise<void>;
  onLogMeal: (meal: Meal, mealType: MealType) => Promise<void>;
}

export const MealsTab: React.FC<MealsTabProps> = ({
  meals,
  foods,
  onSaveMeal,
  onDeleteMeal,
  onLogMeal,
}) => {
  const insets = useSafeAreaInsets();
  const [modalVisible, setModalVisible] = useState(false);
  const [draftId, setDraftId] = useState<number | undefined>(undefined);
  const [draftName, setDraftName] = useState('');
  const [draftItems, setDraftItems] = useState<MealItem[]>([]);
  const [foodSearch, setFoodSearch] = useState('');

  // Log meal selector modal
  const [logMealTarget, setLogMealTarget] = useState<Meal | null>(null);
  const [chosenMealType, setChosenMealType] = useState<MealType>('lunch');

  const openCreateMeal = () => {
    setDraftId(undefined);
    setDraftName('');
    setDraftItems([]);
    setFoodSearch('');
    setModalVisible(true);
  };

  const openEditMeal = (m: Meal) => {
    setDraftId(m.id);
    setDraftName(m.name);
    setDraftItems(m.items.map(i => ({ ...i })));
    setFoodSearch('');
    setModalVisible(true);
  };

  const toggleFoodItem = (f: Food) => {
    const existing = draftItems.find(i => i.foodId === f.id);
    if (existing) {
      setDraftItems(draftItems.filter(i => i.foodId !== f.id));
    } else {
      setDraftItems([
        ...draftItems,
        {
          foodId: f.id,
          name: f.name,
          serving: f.serving,
          protein: f.protein,
          calories: f.calories,
          carbs: f.carbs || 0,
          fat: f.fat || 0,
          quantity: 1,
        },
      ]);
    }
  };

  const updateQuantity = (foodId: number, qtyStr: string) => {
    const q = Math.max(0.1, parseFloat(qtyStr) || 0.1);
    setDraftItems(
      draftItems.map(i => (i.foodId === foodId ? { ...i, quantity: q } : i))
    );
  };

  const changeQuantity = (foodId: number, delta: number) => {
    setDraftItems(prev =>
      prev.map(i => {
        if (i.foodId === foodId) {
          const newQ = Math.max(0.25, Math.round((i.quantity + delta) * 100) / 100);
          return { ...i, quantity: newQ };
        }
        return i;
      })
    );
  };

  const handleSave = async () => {
    if (!draftName.trim()) {
      Alert.alert('Meal Name Required', 'Please enter a name for this meal combo.');
      return;
    }
    if (draftItems.length === 0) {
      Alert.alert('No Foods Added', 'Please select at least one food for this meal.');
      return;
    }

    await onSaveMeal(draftId, draftName.trim(), draftItems);
    setModalVisible(false);
  };

  const handleDelete = (m: Meal) => {
    Alert.alert(
      'Delete Meal Template?',
      `Delete "${m.name}"? Past logs containing this meal will remain intact.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await onDeleteMeal(m.id);
          },
        },
      ]
    );
  };

  const handleConfirmLog = async () => {
    if (!logMealTarget) return;
    await onLogMeal(logMealTarget, chosenMealType);
    setLogMealTarget(null);
    Alert.alert('Added to today', `${logMealTarget.name} was logged as ${chosenMealType}.`);
  };

  const draftTotals = draftItems.reduce(
    (acc, i) => ({
      protein: acc.protein + i.protein * i.quantity,
      calories: acc.calories + i.calories * i.quantity,
      carbs: acc.carbs + i.carbs * i.quantity,
      fat: acc.fat + i.fat * i.quantity,
    }),
    { protein: 0, calories: 0, carbs: 0, fat: 0 }
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1, minWidth: 0, marginRight: 10 }}>
          <Text style={styles.title}>Saved Meals</Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {meals.length} multi-item combo templates
          </Text>
        </View>

        <Pressable style={styles.addBtn} onPress={openCreateMeal}>
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.addBtnText}>Create Meal</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollList,
          { paddingBottom: 95 + Math.max(insets.bottom, 10) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {meals.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="fast-food-outline" size={44} color="#A2B0A6" />
            <Text style={styles.emptyTitle}>No saved meals yet</Text>
            <Text style={styles.emptySub}>
              Group your go-to breakfasts, lunches, or protein shakes into a single combo for fast 1-tap logging.
            </Text>
            <Pressable style={styles.emptyBtn} onPress={openCreateMeal}>
              <Text style={styles.emptyBtnText}>+ Create Your First Meal</Text>
            </Pressable>
          </View>
        ) : (
          meals.map(m => {
            const p = m.items.reduce((s, i) => s + i.protein * i.quantity, 0);
            const c = m.items.reduce((s, i) => s + i.calories * i.quantity, 0);

            return (
              <View key={m.id} style={styles.mealCard}>
                <View style={styles.cardHeader}>
                  <View style={[styles.cardHeaderLeft, { flex: 1, minWidth: 0, marginRight: 8 }]}>
                    <View style={styles.comboIcon}>
                      <Ionicons name="fast-food" size={18} color={Colors.primary} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.mealName} numberOfLines={1}>{m.name}</Text>
                      <Text style={styles.mealCount} numberOfLines={1}>
                        {m.items.length} {m.items.length === 1 ? 'ingredient' : 'ingredients'}
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.cardActions, { flexShrink: 0 }]}>
                    <Pressable
                      style={styles.iconBtn}
                      onPress={() => openEditMeal(m)}
                      hitSlop={8}
                    >
                      <Ionicons name="create-outline" size={18} color={Colors.muted} />
                    </Pressable>
                    <Pressable
                      style={styles.iconBtn}
                      onPress={() => handleDelete(m)}
                      hitSlop={8}
                    >
                      <Ionicons name="trash-outline" size={18} color={Colors.muted} />
                    </Pressable>
                  </View>
                </View>

                {/* Items preview */}
                <View style={styles.itemsList}>
                  {m.items.map((item, idx) => (
                    <Text key={idx} style={styles.itemLine} numberOfLines={1}>
                      • {item.name} <Text style={styles.itemQty}>× {item.quantity}</Text>
                    </Text>
                  ))}
                </View>

                {/* Bottom row with nutrition totals & Log button */}
                <View style={styles.cardFooter}>
                  <View style={[styles.totalsWrap, { flex: 1, minWidth: 0, marginRight: 8 }]}>
                    <Text style={styles.totalProtein} numberOfLines={1}>
                      {Math.round(p * 10) / 10}g Protein
                    </Text>
                    <Text style={styles.totalCalories} numberOfLines={1}>{Math.round(c)} kcal</Text>
                  </View>

                  <Pressable
                    style={[styles.logNowBtn, { flexShrink: 0 }]}
                    onPress={() => {
                      setLogMealTarget(m);
                      setChosenMealType('lunch');
                    }}
                  >
                    <Ionicons name="add" size={16} color="#FFFFFF" />
                    <Text style={styles.logNowBtnText}>Log to Today</Text>
                  </Pressable>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Create / Edit Meal Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.modalContainer}
          >
            <View style={styles.modalCard}>
              {/* Fixed Modal Header */}
              <View style={styles.modalHeader}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.modalTitle}>{draftId ? 'Edit Meal Combo' : 'Create Meal Combo'}</Text>
                  <Text style={styles.modalHeaderSub} numberOfLines={1}>Combine foods into a one-tap meal</Text>
                </View>
                <Pressable onPress={() => setModalVisible(false)} style={styles.closeBtn} hitSlop={8}>
                  <Ionicons name="close" size={20} color={Colors.ink} />
                </Pressable>
              </View>

              {/* Calculated Nutrition Summary / Meter - AT THE TOP */}
              <View style={styles.topNutritionCard}>
                <View style={styles.macroMetersRow}>
                  <View style={[styles.macroPill, { backgroundColor: Colors.proteinLight, borderColor: '#BFE7CF' }]}>
                    <Text style={[styles.macroPillLabel, { color: Colors.primaryDark }]}>Protein</Text>
                    <Text style={[styles.macroPillVal, { color: Colors.primaryDark }]}>
                      {Math.round(draftTotals.protein * 10) / 10}g
                    </Text>
                  </View>

                  <View style={[styles.macroPill, { backgroundColor: Colors.caloriesLight, borderColor: '#FED7AA' }]}>
                    <Text style={[styles.macroPillLabel, { color: Colors.caloriesDark }]}>Calories</Text>
                    <Text style={[styles.macroPillVal, { color: Colors.caloriesDark }]}>
                      {Math.round(draftTotals.calories)} kcal
                    </Text>
                  </View>

                  <View style={[styles.macroPill, { backgroundColor: Colors.carbsLight, borderColor: '#BFDBFE' }]}>
                    <Text style={[styles.macroPillLabel, { color: Colors.carbs }]}>Carbs</Text>
                    <Text style={[styles.macroPillVal, { color: Colors.carbs }]}>
                      {Math.round(draftTotals.carbs * 10) / 10}g
                    </Text>
                  </View>

                  <View style={[styles.macroPill, { backgroundColor: Colors.fatLight, borderColor: '#DDD6FE' }]}>
                    <Text style={[styles.macroPillLabel, { color: Colors.fat }]}>Fat</Text>
                    <Text style={[styles.macroPillVal, { color: Colors.fat }]}>
                      {Math.round(draftTotals.fat * 10) / 10}g
                    </Text>
                  </View>
                </View>

                <View style={styles.selectedCountBar}>
                  <Ionicons name="checkmark-circle-outline" size={14} color={Colors.primaryDark} />
                  <Text style={styles.selectedCountText}>
                    {draftItems.length === 0
                      ? 'No items selected yet. Tap foods below to add.'
                      : `${draftItems.length} food item${draftItems.length > 1 ? 's' : ''} selected`}
                  </Text>
                </View>
              </View>

              {/* Meal Name & Food Filter Inputs */}
              <View style={styles.inputsSection}>
                <Text style={styles.inputLabel}>Meal Combo Name</Text>
                <TextInput
                  value={draftName}
                  onChangeText={setDraftName}
                  placeholder="e.g. Post-Workout Shake, Desi Breakfast"
                  placeholderTextColor="#9CA39A"
                  style={styles.input}
                />

                <Text style={styles.inputLabel}>Select Foods from Library</Text>
                <View style={styles.searchBarWrap}>
                  <Ionicons name="search-outline" size={16} color="#94A3B8" />
                  <TextInput
                    value={foodSearch}
                    onChangeText={setFoodSearch}
                    placeholder="Search foods to include..."
                    placeholderTextColor="#9CA39A"
                    style={styles.searchInput}
                  />
                  {foodSearch.length > 0 && (
                    <Pressable onPress={() => setFoodSearch('')} hitSlop={6}>
                      <Ionicons name="close-circle" size={16} color="#94A3B8" />
                    </Pressable>
                  )}
                </View>
              </View>

              {/* Scrollable Food Library Picker */}
              <ScrollView
                style={styles.foodPickerScroll}
                contentContainerStyle={styles.foodPickerContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={true}
              >
                {foods
                  .filter(f => f.name.toLowerCase().includes(foodSearch.toLowerCase()))
                  .map(f => {
                    const selectedItem = draftItems.find(i => i.foodId === f.id);
                    return (
                      <View
                        key={f.id}
                        style={[
                          styles.pickerRow,
                          selectedItem && styles.pickerRowSelected,
                        ]}
                      >
                        <Pressable
                          style={[styles.checkbox, selectedItem && styles.checkboxActive]}
                          onPress={() => toggleFoodItem(f)}
                          hitSlop={6}
                        >
                          {selectedItem && <Ionicons name="checkmark" size={14} color="#FFF" />}
                        </Pressable>

                        <Pressable
                          style={styles.pickerFoodInfo}
                          onPress={() => toggleFoodItem(f)}
                        >
                          <Text style={styles.pickerFoodName} numberOfLines={1}>{f.name}</Text>
                          <Text style={styles.pickerFoodSub} numberOfLines={1}>
                            {f.protein}g protein · {f.calories} kcal per {f.serving}
                          </Text>
                        </Pressable>

                        {selectedItem && (
                          <View style={styles.qtyControlWrap}>
                            <Pressable
                              style={styles.stepperMiniBtn}
                              onPress={() => changeQuantity(f.id, -0.25)}
                              hitSlop={6}
                            >
                              <Ionicons name="remove" size={13} color={Colors.ink} />
                            </Pressable>
                            <TextInput
                              value={String(selectedItem.quantity)}
                              onChangeText={v => updateQuantity(f.id, v)}
                              keyboardType="decimal-pad"
                              style={styles.qtyInput}
                            />
                            <Pressable
                              style={styles.stepperMiniBtn}
                              onPress={() => changeQuantity(f.id, 0.25)}
                              hitSlop={6}
                            >
                              <Ionicons name="add" size={13} color={Colors.ink} />
                            </Pressable>
                          </View>
                        )}
                      </View>
                    );
                  })}
              </ScrollView>

              {/* Fixed Bottom Save Action */}
              <View style={[styles.bottomSaveSection, { paddingBottom: Math.max(insets.bottom, 14) }]}>
                <Pressable style={styles.saveSubmitBtn} onPress={handleSave}>
                  <Text style={styles.saveSubmitBtnText}>Save Meal Template</Text>
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Log Meal Slot Modal (Polished popup) */}
      <Modal visible={!!logMealTarget} transparent animationType="fade" onRequestClose={() => setLogMealTarget(null)}>
        <View style={styles.popupBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setLogMealTarget(null)} />
          <View style={styles.slotCard}>
            <View style={styles.popupHeader}>
              <View style={styles.popupHeaderIcon}>
                <Ionicons name="restaurant" size={18} color={Colors.primary} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.slotTitle} numberOfLines={1}>Log to Today</Text>
                <Text style={styles.slotSub} numberOfLines={1}>"{logMealTarget?.name}"</Text>
              </View>
              <Pressable onPress={() => setLogMealTarget(null)} hitSlop={8} style={styles.popupCloseBtn}>
                <Ionicons name="close" size={18} color={Colors.inkSecondary} />
              </Pressable>
            </View>

            <Text style={styles.slotSectionLabel}>Choose Meal Category</Text>
            <View style={styles.slotRow}>
              {[
                { id: 'breakfast', label: 'Breakfast', icon: 'sunny-outline' },
                { id: 'lunch', label: 'Lunch', icon: 'restaurant-outline' },
                { id: 'dinner', label: 'Dinner', icon: 'moon-outline' },
                { id: 'snack', label: 'Snack', icon: 'cafe-outline' },
              ].map(m => (
                <Pressable
                  key={m.id}
                  onPress={() => setChosenMealType(m.id as MealType)}
                  style={[
                    styles.slotBtn,
                    chosenMealType === m.id && styles.slotBtnActive,
                  ]}
                >
                  <Ionicons
                    name={m.icon as any}
                    size={16}
                    color={chosenMealType === m.id ? Colors.primaryDark : Colors.muted}
                  />
                  <Text
                    style={[
                      styles.slotBtnText,
                      chosenMealType === m.id && styles.slotBtnTextActive,
                    ]}
                  >
                    {m.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.slotActionBtns}>
              <Pressable style={styles.slotCancel} onPress={() => setLogMealTarget(null)}>
                <Text style={styles.slotCancelText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.slotConfirm} onPress={handleConfirmLog}>
                <Text style={styles.slotConfirmText}>Add to Today</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 18,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.ink,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 11,
    color: Colors.muted,
    marginTop: 2,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  scrollList: {
    paddingBottom: 24,
    gap: 12,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EEF2EC',
    ...Shadows.soft,
    gap: 10,
    marginTop: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.ink,
  },
  emptySub: {
    fontSize: 12,
    color: Colors.muted,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 12,
  },
  emptyBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    marginTop: 6,
  },
  emptyBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  mealCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#EEF2EC',
    ...Shadows.soft,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  comboIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealName: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.ink,
  },
  mealCount: {
    fontSize: 11,
    color: Colors.muted,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 6,
  },
  iconBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#F8FAF8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemsList: {
    paddingLeft: 6,
    gap: 4,
  },
  itemLine: {
    fontSize: 12,
    color: Colors.inkSecondary,
  },
  itemQty: {
    fontWeight: '700',
    color: Colors.muted,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F6F2',
  },
  totalsWrap: {
    gap: 2,
  },
  totalProtein: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.primaryDark,
  },
  totalCalories: {
    fontSize: 11,
    color: Colors.muted,
  },
  logNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  logNowBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 18, 0.45)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    width: '100%',
    height: '92%',
  },
  modalCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 18,
    ...Shadows.floating,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2EC',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.ink,
    letterSpacing: -0.3,
  },
  modalHeaderSub: {
    fontSize: 11,
    color: Colors.muted,
    marginTop: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F3F5F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topNutritionCard: {
    backgroundColor: '#F8FAF8',
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2EC',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  macroMetersRow: {
    flexDirection: 'row',
    gap: 6,
  },
  macroPill: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  macroPillLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  macroPillVal: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  selectedCountBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 2,
  },
  selectedCountText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.inkSecondary,
  },
  inputsSection: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 6,
    gap: 4,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.inkSecondary,
    marginTop: 4,
  },
  input: {
    backgroundColor: '#F8FAF8',
    borderWidth: 1,
    borderColor: '#E6EBE4',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
    fontSize: 13,
    color: Colors.ink,
  },
  searchBarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAF8',
    borderWidth: 1,
    borderColor: '#E6EBE4',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: Colors.ink,
    padding: 0,
  },
  foodPickerScroll: {
    flex: 1,
    paddingHorizontal: 18,
  },
  foodPickerContent: {
    paddingVertical: 6,
    gap: 6,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EEF2EC',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  pickerRowSelected: {
    backgroundColor: '#F3FAF5',
    borderColor: '#BEE3CB',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#B4BFB2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  pickerFoodInfo: {
    flex: 1,
    minWidth: 0,
  },
  pickerFoodName: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.ink,
  },
  pickerFoodSub: {
    fontSize: 10,
    color: Colors.muted,
    marginTop: 2,
  },
  qtyControlWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D7E2D9',
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  stepperMiniBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: '#F3F6F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyInput: {
    width: 38,
    paddingVertical: 2,
    paddingHorizontal: 2,
    fontSize: 12,
    textAlign: 'center',
    fontWeight: '800',
    color: Colors.ink,
  },
  bottomSaveSection: {
    paddingHorizontal: 18,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#EEF2EC',
    backgroundColor: '#FFFFFF',
  },
  saveSubmitBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 13,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.glow(Colors.primary),
  },
  saveSubmitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  popupBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 18, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  slotCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    width: '100%',
    maxWidth: 360,
    borderWidth: 1,
    borderColor: '#E6EAE4',
    ...Shadows.floating,
    gap: 12,
  },
  popupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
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
  slotTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.ink,
    letterSpacing: -0.3,
  },
  slotSub: {
    fontSize: 12,
    color: Colors.muted,
  },
  slotSectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.inkSecondary,
    marginTop: 2,
  },
  slotRow: {
    flexDirection: 'row',
    gap: 6,
  },
  slotBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 12,
    backgroundColor: '#F8FAF8',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: '#E6EBE4',
  },
  slotBtnActive: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  slotBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.inkSecondary,
  },
  slotBtnTextActive: {
    color: Colors.primaryDark,
    fontWeight: '800',
  },
  slotActionBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  slotCancel: {
    flex: 1,
    backgroundColor: '#F3F6F2',
    borderWidth: 1,
    borderColor: '#E6EAE4',
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  slotCancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.inkSecondary,
  },
  slotConfirm: {
    flex: 1,
    backgroundColor: Colors.primary,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  slotConfirmText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
