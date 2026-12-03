const AtomicAnimate = (function() {
    // Коллекция предустановленных анимаций
    const animations = {
        fade: {
            enter: (el, done) => {
                el.style.opacity = 0;
                
                // Фиксируем размеры для предотвращения скачков
                const height = el.offsetHeight;
                
                // Запускаем анимацию
                requestAnimationFrame(() => {
                    el.style.transition = 'opacity 0.3s ease';
                    el.style.opacity = 1;
                    
                    // Вызываем колбэк после завершения
                    el.addEventListener('transitionend', function onEnd() {
                        el.removeEventListener('transitionend', onEnd);
                        done();
                    });
                });
            },
            leave: (el, done) => {
                // Фиксируем размеры для предотвращения скачков
                const height = el.offsetHeight;
                
                el.style.transition = 'opacity 0.3s ease';
                el.style.opacity = 0;
                
                el.addEventListener('transitionend', function onEnd() {
                    el.removeEventListener('transitionend', onEnd);
                    done();
                });
            }
        },
        slide: {
            enter: (el, done) => {
                // Сохраняем высоту элемента
                const height = el.offsetHeight;
                
                // Устанавливаем начальное состояние
                el.style.overflow = 'hidden';
                el.style.height = 0;
                el.style.opacity = 0;
                
                // Запускаем анимацию
                requestAnimationFrame(() => {
                    el.style.transition = 'height 0.3s ease, opacity 0.3s ease';
                    el.style.height = `${height}px`;
                    el.style.opacity = 1;
                    
                    el.addEventListener('transitionend', function onEnd() {
                        el.removeEventListener('transitionend', onEnd);
                        el.style.height = '';
                        done();
                    });
                });
            },
            leave: (el, done) => {
                // Сохраняем высоту элемента
                const height = el.offsetHeight;
                
                // Устанавливаем начальное состояние
                el.style.overflow = 'hidden';
                el.style.height = `${height}px`;
                
                // Запускаем анимацию
                requestAnimationFrame(() => {
                    el.style.transition = 'height 0.3s ease, opacity 0.3s ease';
                    el.style.height = 0;
                    el.style.opacity = 0;
                    
                    el.addEventListener('transitionend', function onEnd() {
                        el.removeEventListener('transitionend', onEnd);
                        done();
                    });
                });
            }
        },
        zoom: {
            enter: (el, done) => {
                el.style.transformOrigin = 'center';
                el.style.transform = 'scale(0.5)';
                el.style.opacity = 0;
                
                requestAnimationFrame(() => {
                    el.style.transition = 'transform 0.3s ease, opacity 0.3s ease';
                    el.style.transform = 'scale(1)';
                    el.style.opacity = 1;
                    
                    el.addEventListener('transitionend', function onEnd() {
                        el.removeEventListener('transitionend', onEnd);
                        done();
                    });
                });
            },
            leave: (el, done) => {
                el.style.transformOrigin = 'center';
                el.style.transition = 'transform 0.3s ease, opacity 0.3s ease';
                el.style.transform = 'scale(0.5)';
                el.style.opacity = 0;
                
                el.addEventListener('transitionend', function onEnd() {
                    el.removeEventListener('transitionend', onEnd);
                    done();
                });
            }
        },
        bounceIn: {
            enter: (el, done) => {
                el.style.transformOrigin = 'center';
                el.style.transform = 'scale(0)';
                el.style.opacity = 0;
                
                requestAnimationFrame(() => {
                    el.style.transition = 'transform 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275), opacity 0.5s ease';
                    el.style.transform = 'scale(1.1)';
                    el.style.opacity = 1;
                    
                    setTimeout(() => {
                        el.style.transform = 'scale(1)';
                        
                        el.addEventListener('transitionend', function onEnd() {
                            el.removeEventListener('transitionend', onEnd);
                            done();
                        });
                    }, 300);
                });
            },
            leave: (el, done) => {
                el.style.transformOrigin = 'center';
                el.style.transition = 'transform 0.3s ease, opacity 0.3s ease';
                el.style.transform = 'scale(0.8)';
                el.style.opacity = 0;
                
                el.addEventListener('transitionend', function onEnd() {
                    el.removeEventListener('transitionend', onEnd);
                    done();
                });
            }
        }
    };
    
    // Анимация появления элемента
    function enter(el, animation, done) {
        if (typeof animation === 'string') {
            const preset = animations[animation];
            if (preset) {
                preset.enter(el, done);
            } else {
                console.warn(`[AtomicAnimate] Unknown animation: ${animation}`);
                done();
            }
        } else if (animation && typeof animation === 'object' && animation.enter) {
            animation.enter(el, done);
        } else if (typeof animation === 'function') {
            animation(el, done);
        } else {
            done();
        }
    }
    
    // Анимация исчезновения элемента
    function leave(el, animation, done) {
        if (typeof animation === 'string') {
            const preset = animations[animation];
            if (preset) {
                preset.leave(el, done);
            } else {
                console.warn(`[AtomicAnimate] Unknown animation: ${animation}`);
                done();
            }
        } else if (animation && typeof animation === 'object' && animation.leave) {
            animation.leave(el, done);
        } else if (typeof animation === 'function') {
            animation(el, done);
        } else {
            done();
        }
    }
    
    // Обертка для анимированного перехода
    function createTransition(options = {}) {
        const defaultAnimation = options.name || 'fade';
        
        return {
            beforeEnter: (el) => {
                if (options.beforeEnter) {
                    options.beforeEnter(el);
                }
            },
            enter: (el, done) => {
                enter(el, defaultAnimation, () => {
                    if (options.afterEnter) {
                        options.afterEnter(el);
                    }
                    done();
                });
            },
            beforeLeave: (el) => {
                if (options.beforeLeave) {
                    options.beforeLeave(el);
                }
            },
            leave: (el, done) => {
                leave(el, defaultAnimation, () => {
                    if (options.afterLeave) {
                        options.afterLeave(el);
                    }
                    done();
                });
            }
        };
    }
    
    // Анимированное переключение между элементами
    function animateSwitch(oldEl, newEl, animation, container, callback) {
        if (!oldEl) {
            // Если старого элемента нет, просто показываем новый
            container.appendChild(newEl);
            enter(newEl, animation, callback);
            return;
        }
        
        // Сначала скрываем старый элемент
        leave(oldEl, animation, () => {
            if (container.contains(oldEl)) {
                container.removeChild(oldEl);
            }
            
            // Затем показываем новый
            container.appendChild(newEl);
            enter(newEl, animation, callback);
        });
    }
    
    // Добавление новой анимации
    function registerAnimation(name, enterFn, leaveFn) {
        animations[name] = {
            enter: enterFn,
            leave: leaveFn
        };
    }
    
    // Анимация списка элементов
    function animateList(container, items, template, animation = 'fade', keyFn = item => item.id) {
        const oldElements = Array.from(container.children);
        const oldKeys = oldElements.map(el => el.dataset.key);
        
        // Создаем новые элементы
        const fragment = document.createDocumentFragment();
        const newElements = items.map(item => {
            const key = keyFn(item);
            const existingEl = oldElements.find(el => el.dataset.key === String(key));
            
            if (existingEl) {
                // Если элемент уже есть, обновляем его
                const newContent = template(item);
                if (typeof newContent === 'string') {
                    existingEl.innerHTML = newContent;
                } else if (newContent instanceof Node) {
                    existingEl.innerHTML = '';
                    existingEl.appendChild(newContent);
                }
                return existingEl;
            } else {
                // Создаем новый элемент
                const newEl = document.createElement('div');
                newEl.dataset.key = key;
                const content = template(item);
                if (typeof content === 'string') {
                    newEl.innerHTML = content;
                } else if (content instanceof Node) {
                    newEl.appendChild(content);
                }
                
                // Добавляем в документ скрытым
                newEl.style.opacity = '0';
                fragment.appendChild(newEl);
                return newEl;
            }
        });
        
        // Добавляем новые элементы в контейнер
        container.appendChild(fragment);
        
        // Находим элементы для удаления
        const elementsToRemove = oldElements.filter(el => {
            const key = el.dataset.key;
            return !items.some(item => String(keyFn(item)) === key);
        });
        
        // Анимируем удаление
        elementsToRemove.forEach(el => {
            leave(el, animation, () => {
                if (container.contains(el)) {
                    container.removeChild(el);
                }
            });
        });
        
        // Анимируем новые элементы
        newElements.forEach(el => {
            if (!oldKeys.includes(el.dataset.key)) {
                enter(el, animation, () => {});
            }
        });
    }
    
    return {
        animations,
        enter,
        leave,
        createTransition,
        animateSwitch,
        registerAnimation,
        animateList
    };
})();
