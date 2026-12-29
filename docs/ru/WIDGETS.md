# Виджеты главного экрана

## Обзор

Приложение поставляется с четырьмя Android-виджетами для главного экрана, построенными на [`react-native-android-widget`](https://github.com/sAleksovski/react-native-android-widget).

| Виджет | Имя в коде | Размер | Обновление |
|--------|-----------|--------|------------|
| Бюджет — Сегодня | `BudgetWidgetSmall` | 110×40 dp | каждые 30 мин |
| Бюджет — Неделя | `BudgetWidgetMedium` | 250×110 dp | каждые 30 мин |
| Бюджет — Обзор | `BudgetWidgetLarge` | 250×180 dp | каждые 30 мин |
| Бюджет — Быстрое добавление | `QuickActionWidget` | 250×60 dp | никогда (0) |

---

## Архитектура

```
apps/mobile/
├── src/widgets/
│   ├── BudgetWidgetSmall.tsx        # Компонент малого виджета
│   ├── BudgetWidgetMedium.tsx       # Компонент среднего виджета
│   ├── BudgetWidgetLarge.tsx        # Компонент большого виджета
│   ├── QuickActionWidget.tsx        # Виджет «Быстрое добавление» (статичный)
│   ├── widgetTaskHandler.tsx        # Роутинг событий Android к компонентам
│   └── index.ts                     # Реэкспорт всех виджетов
├── src/services/
│   └── widgetData.ts                # Мост данных (хранилища Zustand → защищённое хранилище → виджет)
│
├── android/app/src/main/
│   ├── java/com/budget/assistant/widget/
│   │   ├── BudgetWidgetSmall.java   # Расширяет RNWidgetProvider
│   │   ├── BudgetWidgetMedium.java
│   │   ├── BudgetWidgetLarge.java
│   │   └── QuickActionWidget.java   # Расширяет RNWidgetProvider
│   ├── res/xml/
│   │   ├── widgetprovider_budgetwidgetsmall.xml
│   │   ├── widgetprovider_budgetwidgetmedium.xml
│   │   ├── widgetprovider_budgetwidgetlarge.xml
│   │   └── widgetprovider_quickactionwidget.xml
│   ├── res/values/strings.xml       # Строки описания виджетов
│   └── AndroidManifest.xml          # Записи <receiver> для каждого виджета
│
├── index.js                         # registerWidgetTaskHandler(widgetTaskHandler)
└── app.json                         # Конфиг плагина (массив widgets)
```

---

## Компоненты виджетов

Все виджеты — это React-компоненты, которые рендерятся через примитивы `FlexWidget` / `TextWidget` / `ImageWidget` из `react-native-android-widget`. Стандартные компоненты React Native здесь не работают: Android рисует виджет вне приложения.

### Виджеты с данными (Small / Medium / Large)

Виджеты не обращаются к базе данных. Пока приложение работает, `refreshWidgetData()` (`src/services/widgetData.ts`, вызывается из `expenseStore`) считает цифры по хранилищам Zustand, сохраняет их уже отформатированными в `expo-secure-store` под ключом `widget_data` и просит Android перерисовать три виджета с данными. `widgetTaskHandler.tsx` только читает эту копию, поэтому обновление раз в 30 минут повторяет цифры последнего обновления в приложении. Если сохранённых данных нет, виджет предлагает открыть приложение.

Цифры показаны в основной валюте аккаунта, а суммы видны, даже если приложение их скрывает (режим приватности).

```typescript
// widgetTaskHandler.tsx (упрощённо)
case 'WIDGET_ADDED':
case 'WIDGET_UPDATE':
case 'WIDGET_RESIZED': {
  const data = await WidgetDataService.getWidgetData();
  // Quick Add нужны только переведённые подписи кнопок
  if (widgetName === WIDGET_NAMES.QUICK_ACTION) {
    props.renderWidget(<QuickActionWidget labels={data?.labels} />);
    break;
  }
  // ... рендер нужного виджета
}
```

### Виджет «Быстрое добавление»

`QuickActionWidget` — **статичный виджет**: три кнопки с deep link, на каждой иконка из `assets/widget-icons/` и подпись. Подписи берутся из сохранённых данных на языке приложения, запасной вариант — английский. Упрощённо:

```tsx
<FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: 'budget://expense/voice' }}>
  <ImageWidget image={require('@/../assets/widget-icons/voice_input.png')} /> {labels.voice}
</FlexWidget>
<FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: 'budget://expense/receipt' }}>
  <ImageWidget image={require('@/../assets/widget-icons/scan_receipt.png')} /> {labels.scan}
</FlexWidget>
<FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: 'budget://expense/new' }}>
  <ImageWidget image={require('@/../assets/widget-icons/add_expense.png')} /> {labels.add}
</FlexWidget>
```

---

## Схема Deep Link

Приложение использует URI-схему `budget://` (определена в `app.json` → `"scheme": "budget"`).

Deep link виджетов:

| Кнопка | URI | Открывает |
|--------|-----|-----------|
| Голос | `budget://expense/voice` | `app/expense/voice.tsx` |
| Скан | `budget://expense/receipt` | `app/expense/receipt.tsx` |
| Добавить | `budget://expense/new` | `app/expense/new.tsx` |

Тест через adb:
```bash
adb shell am start -a android.intent.action.VIEW \
  -d "budget://expense/voice" com.budget.assistant
```

---

## Регистрация

### 1. Java-класс провайдера

Каждый виджет требует минимального Java-класса, расширяющего `RNWidgetProvider`:

```java
// android/app/src/main/java/com/budget/assistant/widget/QuickActionWidget.java
package com.budget.assistant.widget;
import com.reactnativeandroidwidget.RNWidgetProvider;
public class QuickActionWidget extends RNWidgetProvider {}
```

### 2. XML-конфиг провайдера

```xml
<!-- android/app/src/main/res/xml/widgetprovider_quickactionwidget.xml -->
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="250dp"
    android:minHeight="60dp"
    android:resizeMode="none"
    android:updatePeriodMillis="0"
    android:initialLayout="@layout/rn_widget"
    android:widgetCategory="home_screen"
    android:description="@string/widget_quickactionwidget_description"
    android:previewImage="@drawable/quickactionwidget_preview" />
```

### 3. Receiver в AndroidManifest.xml

```xml
<receiver android:name=".widget.QuickActionWidget"
          android:exported="false"
          android:label="Budget - Quick Add">
  <intent-filter>
    <action android:name="android.appwidget.action.APPWIDGET_UPDATE"/>
    <action android:name="com.budget.assistant.WIDGET_CLICK"/>
  </intent-filter>
  <meta-data android:name="android.appwidget.provider"
             android:resource="@xml/widgetprovider_quickactionwidget"/>
</receiver>
```

### 4. Запись в app.json

```json
{
  "name": "QuickActionWidget",
  "label": "Budget - Quick Add",
  "minWidth": "250dp",
  "minHeight": "60dp",
  "description": "Quick buttons to add expenses by voice, scan, or manually",
  "previewImage": "./assets/widget-quickaction-preview.png",
  "resizeMode": "none",
  "updatePeriodMillis": 0,
  "taskHandlerName": "BUDGET_WIDGET_TASK_HANDLER"
}
```

### 5. Case в task handler

```typescript
// widgetTaskHandler.tsx — добавить в WIDGET_NAMES и в switch
const WIDGET_NAMES = {
  SMALL: 'BudgetWidgetSmall',
  MEDIUM: 'BudgetWidgetMedium',
  LARGE: 'BudgetWidgetLarge',
  QUICK_ACTION: 'QuickActionWidget', // ← новый
} as const;
```

---

## Чек-лист добавления нового виджета

- [ ] Создать `src/widgets/MyWidget.tsx` (JSX с FlexWidget/TextWidget)
- [ ] Экспортировать из `src/widgets/index.ts`
- [ ] Добавить константу имени + case в `widgetTaskHandler.tsx`
- [ ] Создать `android/.../widget/MyWidget.java`
- [ ] Создать `android/.../res/xml/widgetprovider_mywidget.xml`
- [ ] Добавить `<receiver>` в `AndroidManifest.xml`
- [ ] Добавить строку в `res/values/strings.xml`
- [ ] Добавить запись в массив `widgets` в `app.json`
- [ ] Добавить превью-изображение в `assets/` и в `res/drawable*`
- [ ] Если виджет показывает данные, дополнить `src/services/widgetData.ts` и его список перерисовываемых виджетов
- [ ] Выполнить `npx expo run:android`

---

## Сборка и тестирование

```bash
# Требуется полная пересборка нативного кода после изменений манифеста
cd apps/mobile
npx expo run:android

# Тест deep link виджетов
adb shell am start -a android.intent.action.VIEW \
  -d "budget://expense/voice" com.budget.assistant
```

> **Важно**: Android-проект хранится в репозитории и правится вручную. Не запускайте `npx expo prebuild --clean`: команда создаёт проект заново и удаляет собственный нативный код (см. `docs/wiki/features/mobile-native-constraints.md`). Одной записи в `app.json` недостаточно — повторите изменение в манифесте, XML и Java-классе.
