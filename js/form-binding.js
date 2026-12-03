const AtomicForms = (function() {
    // Создание двустороннего связывания для полей формы
    function createBinding(component, formSelector) {
        const form = formSelector 
            ? (typeof formSelector === 'string' ? document.querySelector(formSelector) : formSelector)
            : (component.element?.querySelector('form') || component.element);
            
        if (!form) {
            console.error('[AtomicForms] Form element not found');
            return null;
        }
        
        // Связываем поля формы с состоянием компонента
        const inputs = form.querySelectorAll('input, select, textarea');
        
        inputs.forEach(input => {
            // Получаем имя поля
            const fieldName = input.name || input.id;
            if (!fieldName) return;
            
            // Инициализация поля из состояния компонента
            if (component.state[fieldName] !== undefined) {
                setInputValue(input, component.state[fieldName]);
            }
            
            // Добавляем обработчик события для обновления состояния
            const eventName = input.tagName === 'SELECT' || input.type === 'checkbox' || input.type === 'radio'
                ? 'change'
                : 'input';
            input.addEventListener(eventName, () => {
                let value;
                
                if (input.type === 'checkbox') {
                    value = input.checked;
                } else if (input.type === 'radio') {
                    if (input.checked) {
                        value = input.value;
                    } else {
                        return; // Пропускаем не выбранные радио-кнопки
                    }
                } else if (input.type === 'number' || input.type === 'range') {
                    value = input.valueAsNumber;
                } else {
                    value = input.value;
                }
                
                component.state[fieldName] = value;
            });
        });
        
        return {
            // Получение данных формы в виде объекта
            getData() {
                const formData = {};
                inputs.forEach(input => {
                    const fieldName = input.name || input.id;
                    if (!fieldName) return;
                    
                    if (input.type === 'checkbox') {
                        formData[fieldName] = input.checked;
                    } else if (input.type === 'radio') {
                        if (input.checked) {
                            formData[fieldName] = input.value;
                        }
                    } else {
                        formData[fieldName] = input.value;
                    }
                });
                return formData;
            },
            
            // Сброс полей формы
            reset() {
                form.reset();
                // Обновляем состояние компонента
                inputs.forEach(input => {
                    const fieldName = input.name || input.id;
                    if (!fieldName) return;
                    
                    if (input.type === 'checkbox') {
                        component.state[fieldName] = input.checked;
                    } else if (input.type === 'radio') {
                        if (input.checked) {
                            component.state[fieldName] = input.value;
                        }
                    } else {
                        component.state[fieldName] = input.value;
                    }
                });
            }
        };
    }
    
    // Устанавливает значение в поле формы в зависимости от типа
    function setInputValue(input, value) {
        if (input.type === 'checkbox') {
            input.checked = Boolean(value);
            input.defaultChecked = Boolean(value);
        } else if (input.type === 'radio') {
            const checked = input.value === String(value);
            input.checked = checked;
            input.defaultChecked = checked;
        } else if (input.type === 'number' || input.type === 'range') {
            input.valueAsNumber = Number(value);
            input.defaultValue = String(value);
        } else {
            input.value = value;
            input.defaultValue = value;
        }
    }
    
    // Создание формы с валидацией
    function createForm(component, options = {}) {
        const formSelector = options.formSelector;
        const fields = options.fields || [];
        const onSubmit = options.onSubmit;
        const onValidate = options.onValidate;
        
        const form = formSelector 
            ? (typeof formSelector === 'string' ? document.querySelector(formSelector) : formSelector)
            : (component.element?.querySelector('form') || component.element);
            
        if (!form) {
            console.error('[AtomicForms] Form element not found');
            return null;
        }
        
        // Создаем базовое связывание
        const binding = createBinding(component, form);
        if (!binding) return null;
        
        // Добавляем обработчики событий
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            
            // Собираем данные формы
            const formData = binding.getData();
            
            // Валидация формы
            const validationResult = validateForm(form, formData);
            
            // Пользовательская валидация
            if (onValidate) {
                const customErrors = onValidate(formData, validationResult.errors);
                if (customErrors) {
                    Object.assign(validationResult.errors, customErrors);
                    validationResult.isValid = Object.keys(validationResult.errors).length === 0;
                }
            }
            
            // Отображаем ошибки
            displayFormErrors(form, validationResult.errors);
            
            // Если форма валидна, вызываем обработчик
            if (validationResult.isValid && onSubmit) {
                onSubmit(formData);
            }
        });
        
        return {
            ...binding,
            
            // Валидация формы
            validate() {
                const formData = binding.getData();
                const validationResult = validateForm(form, formData);
                
                // Пользовательская валидация
                if (onValidate) {
                    const customErrors = onValidate(formData, validationResult.errors);
                    if (customErrors) {
                        Object.assign(validationResult.errors, customErrors);
                        validationResult.isValid = Object.keys(validationResult.errors).length === 0;
                    }
                }
                
                displayFormErrors(form, validationResult.errors);
                return validationResult;
            },
            
            // Установка ошибок вручную
            setErrors(errors) {
                displayFormErrors(form, errors);
            },
            
            // Очистка ошибок
            clearErrors() {
                clearFormErrors(form);
            }
        };
    }
    
    // Валидация формы
    function validateForm(form, formData) {
        const errors = {};
        
        // Получаем все поля формы
        const inputs = form.querySelectorAll('input, select, textarea');
        
        inputs.forEach(input => {
            const fieldName = input.name || input.id;
            if (!fieldName) return;
            
            const value = formData[fieldName];
            
            // Проверка на required
            if (input.required && (value === undefined || value === '')) {
                errors[fieldName] = 'Это поле обязательно для заполнения';
                return;
            }
            
            // Проверка на pattern
            if (input.pattern && value) {
                try {
                    const pattern = new RegExp(input.pattern);
                    if (!pattern.test(value)) {
                        errors[fieldName] = input.title || 'Неверный формат';
                        return;
                    }
                } catch (error) {
                    console.error(`[AtomicForms] Invalid pattern for ${fieldName}:`, error);
                }
            }
            
            // Проверка на type="email"
            if (input.type === 'email' && value) {
                const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                if (!emailPattern.test(value)) {
                    errors[fieldName] = 'Введите корректный email';
                    return;
                }
            }
            
            // Проверка на minlength и maxlength
            if (input.minLength > 0 && value && value.length < input.minLength) {
                errors[fieldName] = `Минимальная длина: ${input.minLength}`;
                return;
            }
            
            if (input.maxLength > 0 && value && value.length > input.maxLength) {
                errors[fieldName] = `Максимальная длина: ${input.maxLength}`;
                return;
            }
            
            // Проверка на min и max для чисел
            if ((input.type === 'number' || input.type === 'range') && value !== undefined) {
                if (input.min !== '' && value < Number(input.min)) {
                    errors[fieldName] = `Минимальное значение: ${input.min}`;
                    return;
                }
                
                if (input.max !== '' && value > Number(input.max)) {
                    errors[fieldName] = `Максимальное значение: ${input.max}`;
                    return;
                }
            }
            
            // Пользовательские атрибуты валидации
            if (input.dataset.validate) {
                try {
                    const validateFn = new Function('value', input.dataset.validate);
                    const isValid = validateFn(value);
                    
                    if (!isValid) {
                        errors[fieldName] = input.dataset.errorMessage || 'Ошибка валидации';
                    }
                } catch (e) {
                    console.error(`[AtomicForms] Error in custom validation for ${fieldName}:`, e);
                }
            }
        });
        
        return {
            isValid: Object.keys(errors).length === 0,
            errors
        };
    }
    
    // Отображение ошибок формы
    function displayFormErrors(form, errors) {
        // Сначала удаляем все ошибки
        clearFormErrors(form);
        
        // Отображаем новые ошибки
        for (const fieldName in errors) {
            const input = form.querySelector(`[name="${fieldName}"], #${fieldName}`);
            if (!input) continue;
            
            // Добавляем класс ошибки
            input.classList.add('atomic-form-error');
            
            // Ищем контейнер для сообщения об ошибке
            let errorContainer = form.querySelector(`.atomic-error-${fieldName}`);
            
            if (!errorContainer) {
                // Создаем контейнер для ошибки, если его нет
                errorContainer = document.createElement('div');
                errorContainer.className = `atomic-error atomic-error-${fieldName}`;
                errorContainer.style.color = 'red';
                errorContainer.style.fontSize = '0.8em';
                errorContainer.style.marginTop = '5px';
                
                // Добавляем после поля ввода
                if (input.parentNode) {
                    input.parentNode.insertBefore(errorContainer, input.nextSibling);
                }
            }
            
            // Устанавливаем сообщение об ошибке
            errorContainer.textContent = errors[fieldName];
        }
    }
    
    // Очистка ошибок формы
    function clearFormErrors(form) {
        // Удаляем классы ошибок
        const errorInputs = form.querySelectorAll('.atomic-form-error');
        errorInputs.forEach(input => input.classList.remove('atomic-form-error'));
        
        // Удаляем сообщения об ошибках
        const errorMessages = form.querySelectorAll('[class^="atomic-error"]');
        errorMessages.forEach(el => el.textContent = '');
    }
    
    return {
        createBinding,
        createForm,
        validateForm,
        displayFormErrors,
        clearFormErrors
    };
})();
