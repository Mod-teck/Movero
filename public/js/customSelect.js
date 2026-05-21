document.addEventListener('DOMContentLoaded', () => {
  function initCustomSelects() {
    document.querySelectorAll('select:not([multiple])').forEach(select => {
      // Skip if already customized
      if (select.dataset.customized) return;
      select.dataset.customized = 'true';

      // Keep select in DOM for form submission and HTML5 validation, but make it invisible
      select.style.position = 'absolute';
      select.style.opacity = '0';
      select.style.pointerEvents = 'none';
      select.style.height = '100%';
      select.style.width = '100%';
      select.style.top = '0';
      select.style.left = '0';
      select.style.zIndex = '-1';

      // Create wrapper
      const wrapper = document.createElement('div');
      wrapper.className = 'custom-select-wrapper';
      
      // Position relative for wrapper to hold the absolute select correctly
      // (We will insert wrapper before the select, then move select inside wrapper)
      select.parentNode.insertBefore(wrapper, select);
      wrapper.appendChild(select);

      // Create trigger
      const trigger = document.createElement('div');
      trigger.className = 'custom-select-trigger';
      
      const label = document.createElement('span');
      label.className = 'custom-select-label';
      label.textContent = select.options[select.selectedIndex]?.text || 'اختر...';
      
      const arrow = document.createElement('div');
      arrow.className = 'custom-select-arrow';
      arrow.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`;
      
      trigger.appendChild(label);
      trigger.appendChild(arrow);
      
      // Create options container
      const optionsContainer = document.createElement('div');
      optionsContainer.className = 'custom-select-options';
      
      const renderOptions = () => {
        optionsContainer.innerHTML = '';
        Array.from(select.options).forEach((option, index) => {
          const optionDiv = document.createElement('div');
          optionDiv.className = 'custom-select-option';
          if (option.selected) {
            optionDiv.classList.add('selected');
          }
          optionDiv.textContent = option.text;
          optionDiv.dataset.value = option.value;
          
          optionDiv.addEventListener('click', (e) => {
            e.stopPropagation();
            // Update original select
            select.selectedIndex = index;
            select.dispatchEvent(new Event('change', { bubbles: true }));
            
            // Update label
            label.textContent = option.text;
            
            // Update selected class
            optionsContainer.querySelectorAll('.custom-select-option').forEach(opt => opt.classList.remove('selected'));
            optionDiv.classList.add('selected');
            
            // Close dropdown
            wrapper.classList.remove('open');
          });
          
          optionsContainer.appendChild(optionDiv);
        });
      };
      
      renderOptions();
      
      wrapper.appendChild(trigger);
      wrapper.appendChild(optionsContainer);
      
      // Toggle dropdown
      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = wrapper.classList.contains('open');
        
        // Close all other dropdowns
        document.querySelectorAll('.custom-select-wrapper.open').forEach(w => {
          w.classList.remove('open');
        });
        
        if (!isOpen) {
          wrapper.classList.add('open');
          
          // Scroll selected item into view if needed
          const selectedOption = optionsContainer.querySelector('.custom-select-option.selected');
          if (selectedOption) {
            optionsContainer.scrollTop = selectedOption.offsetTop - (optionsContainer.clientHeight / 2) + (selectedOption.clientHeight / 2);
          }
        }
      });

      // Listen to changes from outside (e.g., reset forms or script updates)
      select.addEventListener('change', () => {
        const selectedIndex = select.selectedIndex;
        if (selectedIndex >= 0) {
          label.textContent = select.options[selectedIndex].text;
          optionsContainer.querySelectorAll('.custom-select-option').forEach((opt, idx) => {
            if (idx === selectedIndex) {
              opt.classList.add('selected');
            } else {
              opt.classList.remove('selected');
            }
          });
        }
      });
      
      // MutationObserver to rebuild options if the select options change dynamically
      const observer = new MutationObserver(() => {
        renderOptions();
        const selectedIndex = select.selectedIndex;
        if (selectedIndex >= 0) {
          label.textContent = select.options[selectedIndex]?.text || 'اختر...';
        } else {
            label.textContent = 'اختر...';
        }
      });
      observer.observe(select, { childList: true });
    });
  }

  // Initial call
  initCustomSelects();

  // Close dropdowns when clicking outside
  document.addEventListener('click', () => {
    document.querySelectorAll('.custom-select-wrapper.open').forEach(w => {
      w.classList.remove('open');
    });
  });

  // Export for dynamic elements
  window.initCustomSelects = initCustomSelects;
});
