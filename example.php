<?php
require_once 'AtomicReact.php';

// Наследуемся от базового класса AtomicComponent
class CounterComponent extends AtomicComponent {
    public function render() {
        $count = $this->state['count'] ?? 0;
        
        return "
            <h1>Счетчик: {$count}</h1>
            <button data-atomic-event data-event-type='click' data-event-handler='increment'>
                Увеличить
            </button>
            <button data-atomic-event data-event-type='click' data-event-handler='decrement'>
                Уменьшить
            </button>
        ";
    }
    
    public function getJSMethods() {
        return [
            'increment' => "function() { 
                this.state.count++; 
            }",
            'decrement' => "function() { 
                if (this.state.count > 0) this.state.count--; 
            }"
        ];
    }
}

// Создаем компонент калькулятора
class CalculatorComponent extends AtomicComponent {
    public function render() {
        $num1 = $this->state['num1'] ?? 0;
        $num2 = $this->state['num2'] ?? 0;
        $result = $this->state['result'] ?? '';
        
        return "
            <h2>Калькулятор</h2>
            <div>
                <input type='number' value='{$num1}' 
                    data-atomic-event data-event-type='input' data-event-handler='updateNum1'>
                <select data-atomic-event data-event-type='change' data-event-handler='updateOperator'>
                    <option value='+'>+</option>
                    <option value='-'>-</option>
                    <option value='*'>*</option>
                    <option value='/'>/</option>
                </select>
                <input type='number' value='{$num2}' 
                    data-atomic-event data-event-type='input' data-event-handler='updateNum2'>
                <button data-atomic-event data-event-handler='calculate'>=</button>
                <span>{$result}</span>
            </div>
        ";
    }
    
    public function getJSMethods() {
        return [
            'updateNum1' => "function(params, event) { 
                this.state.num1 = parseFloat(event.target.value); 
            }",
            'updateNum2' => "function(params, event) { 
                this.state.num2 = parseFloat(event.target.value); 
            }",
            'updateOperator' => "function(params, event) { 
                this.state.operator = event.target.value; 
            }",
            'calculate' => "function() {
                const num1 = parseFloat(this.state.num1 || 0);
                const num2 = parseFloat(this.state.num2 || 0);
                const op = this.state.operator || '+';
                
                let result;
                switch(op) {
                    case '+': result = num1 + num2; break;
                    case '-': result = num1 - num2; break;
                    case '*': result = num1 * num2; break;
                    case '/': result = num2 !== 0 ? num1 / num2 : 'Ошибка'; break;
                }
                
                this.state.result = result;
            }"
        ];
    }
}

// Подключаем клиентскую библиотеку
echo AtomicReact::renderClientLib();

// Создаем и регистрируем компоненты
$counter = AtomicReact::registerComponent(new CounterComponent([], ['count' => 0]));
$calculator = AtomicReact::registerComponent(new CalculatorComponent([], [
    'num1' => 0, 
    'num2' => 0, 
    'operator' => '+',
    'result' => ''
]));

// Выводим компоненты
echo "<h1>AtomicReact Demo</h1>";
echo $counter->toHTML();
echo $calculator->toHTML();
