<template>
  <div class="inventory-root">
    <!-- ── Header : budget + ressources + mode ── -->
    <div class="inv-header elevation-2 pa-4 d-flex flex-wrap align-center gap-4">
      <!-- Budget Drafts/Dinars -->
      <div class="inv-stat-chip">
        <span class="inv-stat-label">{{ currencyLabel }}</span>
        <input
          v-if="store.editorMode === 'free' && !readonly"
          type="number"
          :value="store.remainingLC"
          @change="e => { const v = (e.target as HTMLInputElement).value; const bonus = store.hasLandlord ? 1000 : 0; store.setManualLC(v === '' ? null : Number(v) - bonus + store.spentLC) }"
          class="inv-lc-inline-input"
          :class="store.remainingLC < 0 ? 'text-red' : ''"
        />
        <span v-else class="inv-stat-value" :class="store.remainingLC < 0 ? 'text-red' : ''">
          {{ store.remainingLC }}
        </span>
        <span v-if="store.editorMode !== 'free'" class="inv-stat-sub inv-muted">(base : {{ store.computedDinars?.value ?? 0 }})</span>
      </div>

      <v-divider vertical class="mx-2" style="height:40px"></v-divider>

      <!-- Ressources -->
      <div class="inv-stat-chip">
        <span class="inv-stat-label">Resources</span>
        <span class="inv-stat-value">
          <template v-if="store.resourceMode !== 'C'">
            {{ store.effectiveResourcesLevel }}
            <span class="inv-stat-sub inv-muted">/ {{ store.baseResourcesLevel }}</span>
          </template>
          <template v-else>
            {{ store.remainingAdvancements }} av.
            <span class="inv-stat-sub inv-muted">(niv. {{ store.effectiveResourcesLevelForModeC }})</span>
          </template>
        </span>
      </div>

      <!-- Info avancements (mode C uniquement) -->
      <div v-if="store.resourceMode === 'C'" class="text-caption inv-muted">
        Base : {{ store.resourceAdvancements }} av. (Ressources {{ store.baseResourcesLevel }})
      </div>

      <!-- Ressources Entrepreneur -->
      <template v-if="store.hasEntrepreneur">
        <v-divider vertical class="mx-2" style="height:40px"></v-divider>
        <div class="inv-stat-chip">
          <span class="inv-stat-label" style="color:#f9a825">Res. Entrepreneur</span>
          <template v-if="store.resourceMode !== 'C'">
            <span class="inv-stat-value" :class="store.effectiveResourcesLevelForOtherCult < 1 ? 'text-red' : ''">
              {{ store.effectiveResourcesLevelForOtherCult }}
            </span>
            <span class="inv-stat-sub inv-muted">/ {{ store.baseResourcesLevel }} −2</span>
          </template>
          <template v-else>
            <span class="inv-stat-value" :class="store.effectiveResourcesLevelForOtherCult < 1 ? 'text-red' : ''">
              {{ store.remainingAdvancements }} av.
            </span>
            <span class="inv-stat-sub inv-muted">(niv. {{ store.effectiveResourcesLevelForOtherCult }})</span>
          </template>
        </div>
      </template>

      <v-divider vertical class="mx-2" style="height:40px"></v-divider>

      <!-- Encombrement -->
      <div class="inv-stat-chip">
        <span class="inv-stat-label">Encumbrance</span>
        <span class="inv-stat-value" :class="encumbrancePenalty > 0 ? 'text-red' : 'text-green'">
          {{ totalEncumbrance }}
        </span>
        <span class="inv-stat-sub inv-muted">/ {{ phyPlusForce }} (BOD+Force+3)</span>
        <span v-if="encumbrancePenalty > 0" class="inv-stat-sub text-red font-weight-bold">
          Malus −{{ encumbrancePenalty }}D
        </span>
      </div>

      <v-spacer></v-spacer>

      <!-- Sélecteur de mode -->
      <div v-if="!readonly" class="d-flex align-center gap-2">
        <span class="text-caption text-uppercase inv-muted mr-1">Resources Mode</span>
        <v-btn-toggle v-model="store.resourceMode" density="compact" variant="outlined" divided mandatory>
          <v-btn value="A" size="small">
            <v-tooltip activator="parent" location="bottom" max-width="300">
              <strong>Mode A — PDF French</strong><br>
              Can be acquired if cost ≤ Resources. The Resources value is reduced by 1 with each purchase.
            </v-tooltip>
            A
          </v-btn>
          <v-btn value="B" size="small">
            <v-tooltip activator="parent" location="bottom" max-width="300">
              <strong>Mode B — Official</strong><br>
              Can be acquired if value ≤ Resources. The value is reduced by 1 only if the object is <em>identical</em> to Resources.
            </v-tooltip>
            B
          </v-btn>
          <v-btn value="C" size="small">
            <v-tooltip activator="parent" location="bottom" max-width="300">
              <strong>Mode C — Katsu</strong><br>
              Each item costs its value in advancements. Losing too many advancements reduces the Resource level.
            </v-tooltip>
            C
          </v-btn>
        </v-btn-toggle>
      </div>
    </div>

    <div class="inv-body">
      <!-- ── Inventaire actuel ── -->
      <div class="inv-section">
        <div class="inv-section-title">Inventory
          <span class="text-caption inv-muted ml-1">({{ store.inventory.length }} object{{ store.inventory.length !== 1 ? 's' : '' }})</span>
        </div>

        <div v-if="store.inventory.length === 0" class="inv-muted text-body-2 pa-2">
          No item acquired.
        </div>

        <v-table v-else density="compact" class="inv-table">
          <thead>
            <tr>
              <th></th>
              <th>Name</th>
              <th>Category</th>
              <th>Armor</th>
              <th>Hand.</th>
              <th>Range</th>
              <th>Damage</th>
              <th>Mag.</th>
              <th>Qualities</th>
              <th>Enc.</th>
              <th>Tech.</th>
              <th>Slots</th>
              <th>Acquired via</th>
              <th v-if="!readonly"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="group in groupedInventory" :key="group.key">
              <template v-if="group.item">
                <td class="inv-img-cell">
                  <img v-if="group.item.image" :src="group.item.image" class="inv-item-img" />
                </td>
                <td class="font-weight-medium">
                  <HoverTooltip :description="group.item.description">
                    <span :class="group.item.description ? 'inv-has-tooltip' : ''">{{ group.item.name }}</span>
                  </HoverTooltip>
                  <v-chip v-if="group.level" size="x-small" color="orange-darken-2" class="ml-1">Niv. {{ group.level }}</v-chip>
                  <v-chip v-if="group.count > 1" size="x-small" color="grey-darken-1" class="ml-1">x{{ group.count }}</v-chip>
                </td>
                <td class="text-caption inv-muted">{{ categoryLabel(group.item.category) }}</td>
                <td>{{ group.item.armorValue ?? '—' }}</td>
                <td>{{ group.item.handling ?? '—' }}</td>
                <td>{{ group.item.range ?? '—' }}</td>
                <td>{{ group.item.damage ?? '—' }}</td>
                <td>{{ group.item.magazine ?? '—' }}</td>
                <td class="text-caption">
                  <template v-if="group.item.properties">
                    <div v-for="(prop, idx) in parseProperties(group.item.properties)" :key="idx">
                      <HoverTooltip :description="getPropertyDescription(prop)">
                        <span :class="getPropertyDescription(prop) ? 'inv-has-tooltip' : ''">{{ prop }}</span>
                      </HoverTooltip>
                    </div>
                  </template>
                  <span v-else class="inv-muted">—</span>
                </td>
                <td>{{ group.item.encumbrance != null ? group.item.encumbrance * group.count : '—' }}</td>
                <td>{{ group.item.techLevel ?? '—' }}</td>
                <td>{{ group.item.slots ?? '—' }}</td>
                <td>
                  <div class="d-flex flex-wrap gap-1">
                    <v-chip
                      v-for="source in group.purchaseMethods"
                      :key="source.method"
                      size="x-small"
                      :color="purchaseMethodColor(source.method)"
                      text-color="white"
                    >
                      {{ purchaseMethodLabel(source.method) }}
                      <span v-if="group.purchaseMethods.length > 1"> x{{ source.count }}</span>
                    </v-chip>
                  </div>
                </td>
                <td v-if="!readonly">
                  <div class="d-flex align-center gap-1">
                    <select
                      v-if="group.item.levelable"
                      class="inv-level-select"
                      :value="group.level ?? 1"
                      :title="group.count > 1 ? 'Change the level of one item in this group' : 'Change item level'"
                      @change="changeOneInventoryLevel(group, $event)"
                    >
                      <option
                        v-for="lvl in availableLevels(group.item)"
                        :key="lvl"
                        :value="lvl"
                        :disabled="!canChangeOneInventoryLevel(group, lvl)"
                      >
                        Lv. {{ lvl }}
                      </option>
                    </select>
                    <button class="inv-remove-btn" title="Remove one item" @click="removeOneFromGroup(group)">×</button>
                  </div>
                </td>
              </template>
            </tr>
          </tbody>
        </v-table>
      </div>

      <!-- ── Catalogue ── -->
      <div v-if="!readonly" class="inv-section">
        <div class="inv-section-title">Catalog</div>

        <!-- Filtres -->
        <div class="d-flex flex-wrap gap-3 mb-3">
          <v-text-field
            v-model="search"
            placeholder="Search..."
            variant="outlined"
            density="compact"
            hide-details
            clearable
            style="max-width:260px"
            prepend-inner-icon="mdi-magnify"
          ></v-text-field>
          <v-select
            v-model="selectedCategory"
            :items="availableCategoryOptions"
            item-title="label"
            item-value="value"
            placeholder="All categories"
            variant="outlined"
            density="compact"
            hide-details
            clearable
            style="max-width:280px"
          ></v-select>
          <v-checkbox
            v-model="showOnlyAffordable"
            density="compact"
            hide-details
            class="mt-1"
          >
            <template #label>
              <span class="inv-checkbox-label">Accessible only</span>
            </template>
          </v-checkbox>
          <v-checkbox
            v-model="showOnlyCult"
            density="compact"
            hide-details
            class="mt-1"
          >
            <template #label>
              <HoverTooltip description="Only the equipment belonging to your cult is displayed. Check this box to filter for cult equipment only.">
                <span class="inv-checkbox-label inv-has-tooltip">Cult Equipment</span>
              </HoverTooltip>
            </template>
          </v-checkbox>
          <v-checkbox
            v-model="showAllCults"
            density="compact"
            hide-details
            class="mt-1"
          >
            <template #label>
              <span class="inv-checkbox-label">Show all cult equipment</span>
            </template>
          </v-checkbox>
        </div>

        <!-- Groupes par catégorie -->
        <div v-if="filteredCatalogGroups.length === 0" class="inv-muted text-body-2 pa-2">
          No items available for the selected filters.
        </div>

        <div v-for="group in filteredCatalogGroups" :key="group.category" class="mb-4">
          <div class="inv-category-header" @click="toggleCategory(group.category)">
            <span>{{ group.label }}</span>
            <span class="inv-category-chevron" :class="{ collapsed: collapsedCategories.has(group.category) }">▾</span>
          </div>
          <v-table v-show="!collapsedCategories.has(group.category)" density="compact" class="inv-table">
            <thead>
              <tr>
                <th></th>
                <th>Name</th>
                <th v-if="hasCaliber(group.items)">Caliber</th>
                <th v-if="hasArmorValue(group.items)">Armor</th>
                <th>Hand.</th>
                <th>Range</th>
                <th>Damage</th>
                <th>Mag.</th>
                <th>Qualities</th>
                <th>Enc.</th>
                <th>Tech.</th>
                <th>Slots.</th>
                <th>Price</th>
                <th v-if="hasResources(group.items)">Res.</th>
                <th>Cult</th>
                <th>Buy</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in group.items"
                :key="item.id"
                :class="{ 'inv-row-unavailable': !canAffordAny(item) }"
              >
                <td class="inv-img-cell">
                  <img v-if="item.image" :src="item.image" class="inv-item-img" />
                </td>
                <td class="font-weight-medium">
                  <HoverTooltip :description="item.description">
                    <span :class="item.description ? 'inv-has-tooltip' : ''">{{ item.name }}</span>
                  </HoverTooltip>
                </td>
                <td v-if="hasCaliber(group.items)">{{ item.caliber ?? '—' }}</td>
                <td v-if="hasArmorValue(group.items)">{{ item.armorValue ?? '—' }}</td>
                <td>{{ item.handling ?? '—' }}</td>
                <td>{{ item.range ?? '—' }}</td>
                <td>{{ item.damage ?? '—' }}</td>
                <td>{{ item.magazine ?? '—' }}</td>
                <td class="text-caption">
                  <template v-if="item.properties">
                    <div v-for="(prop, idx) in parseProperties(item.properties)" :key="idx">
                      <HoverTooltip :description="getPropertyDescription(prop)">
                        <span :class="getPropertyDescription(prop) ? 'inv-has-tooltip' : ''">{{ prop }}</span>
                      </HoverTooltip>
                    </div>
                  </template>
                  <span v-else class="inv-muted">—</span>
                </td>
                <td>{{ item.encumbrance ?? '—' }}</td>
                <td>{{ item.techLevel ?? '—' }}</td>
                <td>{{ item.slots ?? '—' }}</td>
                <td class="text-no-wrap">
                  {{ item.value }} {{ currencyLabel }}
                  <span v-if="item.levelable" class="inv-muted text-caption"> X Level</span>
                </td>
                <td v-if="hasResources(group.items)">
                  <span v-if="item.resources !== undefined">{{ item.resources }}</span>
                  <span v-else class="inv-muted">—</span>
                </td>
                <td class="text-caption">
                  <span v-if="item.cult">{{ $t(`culturesConceptsCults.${item.cult}`) }}</span>
                  <span v-else class="inv-muted">—</span>
                </td>
                <td class="text-no-wrap">
                  <select
                    v-if="item.levelable"
                    class="inv-level-select mr-1"
                    :value="catalogLevel(item)"
                    title="Select item level"
                    @change="setCatalogLevel(item, $event)"
                  >
                    <option v-for="lvl in availableLevels(item)" :key="lvl" :value="lvl">Lv. {{ lvl }}</option>
                  </select>
                  <v-btn
                    v-if="!isOtherCultBlocked(item)"
                    size="x-small"
                    variant="outlined"
                    color="green-darken-2"
                    :disabled="!canBuyWithLC(item, catalogLevel(item))"
                    class="mr-1"
                    @click="store.buyItemWithLC(item.id, catalogLevel(item))"
                  >
                    {{ currencyLabel }}
                  </v-btn>
                  <v-btn
                    v-if="item.resources !== undefined && item.cult !== undefined && (item.cult === store.cult?.name || item.cult === store.imposteurCult?.name || store.renegadeCults.some(c => c.name === item.cult) || store.hasEntrepreneur || store.editorMode === 'free')"
                    size="x-small"
                    variant="outlined"
                    color="blue-darken-2"
                    :disabled="!canBuyWithResources(item)"
                    class="mr-1"
                    @click="store.buyItemWithResources(item.id, catalogLevel(item))"
                  >
                    Res.
                  </v-btn>
                  <v-btn
                    size="x-small"
                    variant="outlined"
                    color="purple-darken-2"
                    @click="store.addFreeItem(item.id, catalogLevel(item))"
                  >
                    +
                  </v-btn>
                </td>
              </tr>
            </tbody>
          </v-table>
        </div>
      </div>
    </div>
  </div>

</template>

<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useCharacterStore } from '@/store'
import {
  ITEMS,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  advancementsToLevel,
  type Item,
  type ItemCategory,
} from '@/config/items'
import { ResourceMode } from '@/config/items'
import { getPropertyDescription, parseProperties } from '@/config/items/properties'
import { Attributes, Skills } from '@/config/properties'
import HoverTooltip from '@/components/HoverTooltip.vue'

defineProps<{ readonly?: boolean }>()
const store = useCharacterStore()
const i18n = useI18n()
const currencyLabel = computed(() => store.culture?.name === 'africa' ? 'Dinars' : 'Drafts')

// ── Avertissement traduction (EN/DE) ──
const showNotTranslatedDialog = ref(false)
onMounted(() => {
  if (i18n.locale.value === 'en' || i18n.locale.value === 'de') {
    showNotTranslatedDialog.value = true
  }
})

// ── Encombrement ──
const totalEncumbrance = computed(() => store.totalEncumbrance)

const phyPlusForce = computed(() =>
  store.attributeValue(Attributes.body) + store.skillValue(Skills.force) + 3
)

const encumbrancePenalty = computed(() =>
  Math.max(0, totalEncumbrance.value - phyPlusForce.value)
)

// ── Item levels ──
const catalogLevels = ref<Record<string, number>>({})

function maxLevelForItem(item: Item): number {
  const text = `${item.properties ?? ''} ${item.description ?? ''}`.replace(/<[^>]+>/g, ' ')
  const explicitRange = text.match(/(?:level|rating)s?\s*(?:from\s*)?1\s*(?:-|–|to)\s*(\d+)/i)
    || text.match(/upgradable\s*\(\s*1\s*-\s*(\d+)\s*\)/i)
  return explicitRange ? Math.max(1, Number(explicitRange[1])) : 3
}

function availableLevels(item: Item): number[] {
  return Array.from({ length: maxLevelForItem(item) }, (_, index) => index + 1)
}

function catalogLevel(item: Item): number {
  return item.levelable ? (catalogLevels.value[item.id] ?? 1) : 1
}

function setCatalogLevel(item: Item, event: Event) {
  catalogLevels.value = {
    ...catalogLevels.value,
    [item.id]: Number((event.target as HTMLSelectElement).value),
  }
}

// ── Stacking : groupe les entrées identiques (même item + niveau) ──
type PurchaseMethod = 'lc' | 'resources' | 'entrepreneur' | 'free'
type PurchaseMethodGroup = { method: PurchaseMethod; count: number }

function purchaseMethodOf(p: { purchasedWithResources: boolean; entrepreneurResources?: boolean; free?: boolean }): PurchaseMethod {
  if (p.free) return 'free'
  if (p.entrepreneurResources) return 'entrepreneur'
  if (p.purchasedWithResources) return 'resources'
  return 'lc'
}

const groupedInventory = computed(() => {
  const map = new Map<string, { key: string; item: ReturnType<typeof getItem>; level: number | undefined; count: number; purchaseMethods: PurchaseMethodGroup[]; indices: number[] }>()
  store.inventoryItems.forEach(({ purchase, index }) => {
    const method = purchaseMethodOf(purchase)
    const key = `${purchase.itemId}|${purchase.level ?? 1}`
    if (map.has(key)) {
      const g = map.get(key)!
      g.count++
      g.indices.push(index)
      const source = g.purchaseMethods.find(entry => entry.method === method)
      if (source) source.count++
      else g.purchaseMethods.push({ method, count: 1 })
    } else {
      map.set(key, {
        key,
        item: getItem(purchase.itemId),
        level: purchase.level,
        count: 1,
        purchaseMethods: [{ method, count: 1 }],
        indices: [index],
      })
    }
  })
  return [...map.values()]
})

type InventoryGroup = (typeof groupedInventory.value)[number]

function inventoryLevelChangeIndex(group: InventoryGroup, targetLevel: number): number | null {
  const currentLevel = group.level ?? 1
  if (targetLevel === currentLevel || !group.item) return null

  for (let position = group.indices.length - 1; position >= 0; position--) {
    const index = group.indices[position]
    const purchase = store.inventory[index]
    if (!purchase) continue
    if (targetLevel < currentLevel || purchase.free || purchase.purchasedWithResources) return index
    if (store.remainingLC >= group.item.value * (targetLevel - currentLevel)) return index
  }
  return null
}

function canChangeOneInventoryLevel(group: InventoryGroup, targetLevel: number): boolean {
  const currentLevel = group.level ?? 1
  return targetLevel === currentLevel || inventoryLevelChangeIndex(group, targetLevel) !== null
}

function changeOneInventoryLevel(group: InventoryGroup, event: Event) {
  const select = event.target as HTMLSelectElement
  const targetLevel = Number(select.value)
  const index = inventoryLevelChangeIndex(group, targetLevel)
  if (index === null) {
    select.value = String(group.level ?? 1)
    return
  }
  store.setInventoryItemLevel(index, targetLevel)
}

function purchaseMethodColor(method: PurchaseMethod): string {
  if (method === 'entrepreneur') return 'orange-darken-2'
  if (method === 'resources') return 'blue-darken-1'
  if (method === 'free') return 'purple-darken-2'
  return 'green-darken-1'
}

function purchaseMethodLabel(method: PurchaseMethod): string {
  if (method === 'entrepreneur') return 'Ress. Entrepreneur'
  if (method === 'resources') return 'Ressources'
  if (method === 'free') return 'Gratuit'
  return currencyLabel.value
}

function removeOneFromGroup(group: { indices: number[] }) {
  const idx = group.indices[group.indices.length - 1]
  store.removeInventoryItem(idx)
}

const search = ref('')
const selectedCategory = ref<ItemCategory | null>(null)
const showOnlyAffordable = ref(true)
const showOnlyCult = ref(false)
const showAllCults = ref(false)
const collapsedCategories = ref(new Set<ItemCategory>(CATEGORY_ORDER))

function toggleCategory(cat: ItemCategory) {
  if (collapsedCategories.value.has(cat)) {
    collapsedCategories.value.delete(cat)
  } else {
    collapsedCategories.value.add(cat)
  }
  collapsedCategories.value = new Set(collapsedCategories.value)
}

function getItem(id: string) {
  return ITEMS.find(i => i.id === id)
}

function categoryLabel(cat: ItemCategory) {
  return CATEGORY_LABELS[cat] ?? cat
}

function hasCaliber(items: Item[]) {
  return items.some(i => i.caliber !== undefined)
}

function hasResources(items: Item[]) {
  return items.some(i => i.resources !== undefined)
}

function hasArmorValue(items: Item[]) {
  return items.some(i => i.armorValue !== undefined)
}

function isOtherCultBlocked(item: Item): boolean {
  if (item.cult === undefined) return false
  if (item.cult === store.cult?.name) return false
  if (item.cult === store.imposteurCult?.name) return false
  if (store.renegadeCults.some(c => c.name === item.cult)) return false
  if (store.hasEntrepreneur) return false
  if (store.editorMode === 'free') return false
  return true
}

function canBuyWithLC(item: Item, level = 1): boolean {
  if (isOtherCultBlocked(item)) return false
  return store.remainingLC >= item.value * level
}

function canBuyWithResources(item: Item): boolean {
  if (item.resources === undefined) return false

  const isImposteurCult = item.cult !== undefined && item.cult === store.imposteurCult?.name
  const isRenegadeCult = item.cult !== undefined && store.renegadeCults.some(c => c.name === item.cult)
  if (isImposteurCult || isRenegadeCult) {
    const mode = store.resourceMode
    if (mode === ResourceMode.C) return item.resources <= store.effectiveResourcesLevelForModeC
    return item.resources <= store.effectiveResourcesLevel
  }

  const isOtherCult = item.cult !== undefined && item.cult !== store.cult?.name

  if (isOtherCult) {
    if (store.editorMode === 'free') {
      // Mode expert : mêmes règles que son propre culte
      const mode = store.resourceMode
      if (mode === ResourceMode.C) return item.resources <= store.effectiveResourcesLevelForModeC
      return item.resources <= store.effectiveResourcesLevel
    }
    // Entrepreneur uniquement
    const level = store.effectiveResourcesLevelForOtherCult
    return level >= 1 && item.resources <= level
  }

  const mode = store.resourceMode
  if (mode === ResourceMode.A) {
    return item.resources <= store.effectiveResourcesLevel
  } else if (mode === ResourceMode.B) {
    return item.resources <= store.effectiveResourcesLevel
  } else {
    return item.resources <= store.effectiveResourcesLevelForModeC
  }
}

function canAffordAny(item: Item): boolean {
  if (canBuyWithLC(item)) return true
  if (item.resources !== undefined && canBuyWithResources(item)) return true
  return false
}

// Items visibles : filtrés par culte + recherche + catégorie + abordable
const visibleItems = computed(() => {
  const q = (search.value ?? '').trim().toLowerCase()
  return ITEMS.filter(item => {
    // Masquer les items d'un autre culte (sauf si "Montrez tous les équipements de Culte" est coché, ou Imposteur)
    if (!showAllCults.value && item.cult !== undefined && item.cult !== store.cult?.name && item.cult !== store.imposteurCult?.name && !store.renegadeCults.some(c => c.name === item.cult)) return false
    // Filtre équipement de culte
    if (showOnlyCult.value && item.cult === undefined) return false
    // Recherche texte
    if (q && !item.name.toLowerCase().includes(q)) return false
    // Filtre catégorie
    if (selectedCategory.value && item.category !== selectedCategory.value) return false
    // Filtre abordable
    if (showOnlyAffordable.value && !canAffordAny(item)) return false
    return true
  })
})

// Groupement par catégorie, dans l'ordre défini
const filteredCatalogGroups = computed(() => {
  const map = new Map<ItemCategory, Item[]>()
  for (const item of visibleItems.value) {
    const list = map.get(item.category) ?? []
    list.push(item)
    map.set(item.category, list)
  }
  return CATEGORY_ORDER
    .filter(cat => map.has(cat))
    .map(cat => ({ category: cat, label: CATEGORY_LABELS[cat], items: map.get(cat)! }))
})

// Options pour le select catégorie (uniquement celles qui ont des items visibles si pas de recherche)
const availableCategoryOptions = computed(() => {
  const presentCats = new Set(ITEMS
    .filter(i => i.cult === undefined || i.cult === store.cult?.name)
    .map(i => i.category))
  return CATEGORY_ORDER
    .filter(cat => presentCats.has(cat))
    .map(cat => ({ value: cat, label: CATEGORY_LABELS[cat] }))
})
</script>

<style scoped>
.inventory-root {
  min-height: 100%;
  background: rgb(var(--v-theme-surface));
}

.inv-header {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  background: rgb(var(--v-theme-surface-variant));
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), 0.12);
}

.inv-stat-chip {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.inv-stat-label {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(var(--v-theme-on-surface), 0.5);
}

.inv-stat-value {
  font-size: 1.25rem;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface));
}

.inv-lc-inline-input {
  font-size: 1.25rem;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface));
  background: transparent;
  border: none;
  border-bottom: 1px dashed rgba(var(--v-theme-on-surface), 0.4);
  outline: none;
  width: 80px;
  text-align: center;
  -moz-appearance: textfield;
}
.inv-lc-inline-input::-webkit-inner-spin-button,
.inv-lc-inline-input::-webkit-outer-spin-button { -webkit-appearance: none; }
.inv-lc-inline-input:focus {
  border-bottom-color: rgb(var(--v-theme-primary));
}

.inv-stat-sub {
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), 0.5);
}

.inv-body {
  padding: 16px 24px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.inv-section-title {
  font-size: 0.8rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: rgb(var(--v-theme-on-surface));
  border-bottom: 2px solid rgba(var(--v-theme-on-surface), 0.15);
  padding-bottom: 4px;
  margin-bottom: 12px;
}

.inv-category-header {
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgb(var(--v-theme-on-surface));
  background: rgba(var(--v-theme-on-surface), 0.06);
  padding: 4px 8px;
  margin-bottom: 2px;
  border-left: 3px solid rgb(var(--v-theme-error));
  cursor: pointer;
  user-select: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.inv-category-header:hover {
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.inv-category-chevron {
  transition: transform 0.2s ease;
  font-style: normal;
}
.inv-category-chevron.collapsed {
  transform: rotate(-90deg);
}

.inv-table {
  font-size: 0.8rem;
}

.inv-table th {
  font-size: 0.7rem !important;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), 0.55) !important;
  white-space: nowrap;
}

.inv-table td {
  padding-top: 6px !important;
  padding-bottom: 6px !important;
  color: rgb(var(--v-theme-on-surface));
}

.inv-row-unavailable {
  opacity: 0.4;
}

.inv-muted {
  color: rgba(var(--v-theme-on-surface), 0.5);
}

.inv-checkbox-label {
  color: rgb(var(--v-theme-on-surface));
  font-size: 0.875rem;
}

:deep(.v-checkbox .v-selection-control__input > .v-icon) {
  color: rgb(var(--v-theme-on-surface));
}

:deep(.v-checkbox.v-input--dirty .v-selection-control__input > .v-icon) {
  color: rgb(var(--v-theme-primary));
}

.gap-1 { gap: 4px; }
.gap-2 { gap: 8px; }
.gap-3 { gap: 12px; }
.gap-4 { gap: 16px; }

.inv-img-cell {
  width: 32px;
  padding-right: 0 !important;
}

.inv-item-img {
  width: 28px;
  height: 28px;
  object-fit: contain;
  display: block;
  filter: drop-shadow(0 1px 2px rgba(0,0,0,0.5));
}

.inv-has-tooltip {
  border-bottom: 1px dotted rgba(var(--v-theme-on-surface), 0.4);
  cursor: help;
}

.inv-level-select {
  height: 26px;
  min-width: 64px;
  padding: 0 4px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.28);
  border-radius: 4px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
}

.inv-level-select:focus {
  outline: 2px solid rgba(var(--v-theme-primary), 0.35);
  outline-offset: 1px;
}

.inv-remove-btn {
  background: none;
  border: none;
  color: #ef5350;
  font-size: 1.1rem;
  line-height: 1;
  padding: 2px 6px;
  cursor: pointer;
  border-radius: 4px;
}
.inv-remove-btn:hover {
  background: rgba(239, 83, 80, 0.15);
}
</style>
