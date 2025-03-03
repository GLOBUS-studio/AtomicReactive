<?php
require_once '../AtomicReact.php';

// Определяем универсальный компонент, который будет работать и в PHP, и в JS
class UniversalCounter extends AtomicComponent {
    public function render() {
        $count = $this->state['count'] ?? 0;
        
        // Используем тот же шаблон, что и в клиентском компоненте
        return "
        <div class='counter'>
            <h2>{$this->props['title']}</h2>
            <div class='counter-value'>{$count}</div>
            <div class='counter-buttons'>
                <button data-atomic-event data-event-type='click' data-event-handler='decrement'>-</button>
                <button data-atomic-event data-event-type='click' data-event-handler='increment'>+</button>
                <button data-atomic-event data-event-type='click' data-event-handler='reset'>Сброс</button>
            </div>
            <div class='counter-info'>
                " . ($count % 2 === 0 ? 'Четное' : 'Нечетное') . " число
                " . ($count >= 10 ? "<div class='warning'>Большое число!</div>" : "") . "
            </div>
        </div>";
    }
    
    public function getJSMethods() {
        // Те же методы, что и в клиентском компоненте
        return [
            'increment' => "function() { 
                this.state.count++; 
            }",
            'decrement' => "function() { 
                if (this.state.count > 0) {
                    this.state.count--; 
                }
            }",
            'reset' => "function() { 
                this.state.count = 0; 
            }"
        ];
    }
}

// Клиентский JS-код для гидратации
$clientJs = "
<script>
document.addEventListener('DOMContentLoaded', function() {
    // Определяем клиентский компонент с тем же API
    AtomicReact.defineComponent({
        id: 'client-counter',
        template: `
            <div class='counter'>
                <h2>{{ props.title }}</h2>
                <div class='counter-value'>{{ state.count }}</div>
                <div class='counter-buttons'>
                    <button @click='decrement'>-</button>
                    <button @click='increment'>+</button>
                    <button @click='reset'>Сброс</button>
                </div>
                <div class='counter-info'>
                    {{ state.count % 2 === 0 ? 'Четное' : 'Нечетное' }} число
                    <div v-if='state.count >= 10' class='warning'>
                        Большое число!
                    </div>
                </div>
            </div>
        `,
        data: { count: 5 },
        methods: {
            increment() {
                this.state.count++;
            },
            decrement() {
                if (this.state.count > 0) {
                    this.state.count--;
                }
            },
            reset() {
                this.state.count = 0;
            }
        }
    });
    
    // Создаем клиентский компонент
    const clientCounter = AtomicReact.getComponent('client-counter');
    clientCounter.mount('#client-counter-container');
});
</script>
";

// Стили для компонента
$styles = "
<style>
.counter {
    max-width: 300px;
    margin: 20px auto;
    padding: 20px;
    border: 1px solid #ddd;
    border-radius: 8px;
    text-align: center;
}

.counter-value {
    font-size: 3em;
    font-weight: bold;
    margin: 20px 0;
}

.counter-buttons button {
    padding: 5px 20px;
    margin: 0 5px;
    background-color: #2196f3;
    color: white;
    border: none;
    border-radius: 4px;
    font-size: 1.2em;
    cursor: pointer;
}

.counter-buttons button:hover {
    background-color: #0b7dda;
}

.counter-buttons button:last-child {
    background-color: #f44336;
}

.counter-buttons button:last-child:hover {
    background-color: #d32f2f;
}

.counter-info {
    margin-top: 15px;
    color: #666;
}

.warning {
    color: #f44336;
    margin-top: 10px;
    font-weight: bold;
}

.comparison {
    max-width: 800px;
    margin: 0 auto;
    display: flex;
    justify-content: space-between;
}

.column {
    flex: 1;
    padding: 20px;
    border: 1px solid #ddd;
    margin: 10px;
    border-radius: 8px;
}
</style>
";

// Создаем и регистрируем серверный компонент
$serverCounter = AtomicReact::registerComponent(
    new UniversalCounter(['title' => 'Серверный счетчик'], ['count' => 0])
);

// HTML-страница
echo "<!DOCTYPE html>
<html lang='ru'>
<head>
    <meta charset='UTF-8'>
    <meta name='viewport' content='width=device-width, initial-scale=1.0'>
    <title>AtomicReact - Универсальный компонент</title>
    {$styles}
    " . AtomicReact::renderClientLib() . "
    {$clientJs}
</head>
<body>
    <div class='comparison'>
        <div class='column'>
            <h1>Серверный рендеринг</h1>
            <p>Этот компонент изначально отрендерен на сервере, а затем гидратирован на клиенте.</p>
            " . $serverCounter->toHTML() . "
        </div>
        <div class='column'>
            <h1>Клиентский рендеринг</h1>
            <p>Этот компонент полностью создан и отрендерен на клиенте.</p>
            <div id='client-counter-container'></div>
        </div>
    </div>
</body>
</html>";
