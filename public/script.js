document.addEventListener('DOMContentLoaded', () => {

    // Navbar Scroll Effect
    const navbar = document.getElementById('navbar');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });

    // Mobile Menu Toggle
    const menuBtn = document.getElementById('mobile-menu-btn');
    const navLinks = document.querySelector('.nav-links');

    menuBtn.addEventListener('click', () => {
        navLinks.classList.toggle('active');
        const icon = menuBtn.querySelector('i');
        if (navLinks.classList.contains('active')) {
            icon.classList.remove('fa-bars');
            icon.classList.add('fa-xmark');
        } else {
            icon.classList.remove('fa-xmark');
            icon.classList.add('fa-bars');
        }
    });

    // Initial Animations
    setTimeout(() => {
        const animatedElements = document.querySelectorAll('.animate-up, .animate-fade');
        animatedElements.forEach(el => {
            el.classList.add('animated');
        });
    }, 100);

    // Scroll Reveal Animation
    function reveal() {
        var reveals = document.querySelectorAll(".reveal");
        for (var i = 0; i < reveals.length; i++) {
            var windowHeight = window.innerHeight;
            var elementTop = reveals[i].getBoundingClientRect().top;
            var elementVisible = 100;
            if (elementTop < windowHeight - elementVisible) {
                reveals[i].classList.add("active");
            }
        }
    }
    window.addEventListener("scroll", reveal);
    reveal(); // Trigger on load

    // Smooth Scrolling for Anchor Links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            navLinks.classList.remove('active'); // Close mobile menu if open
            if (menuBtn.querySelector('i').classList.contains('fa-xmark')) {
                menuBtn.querySelector('i').classList.remove('fa-xmark');
                menuBtn.querySelector('i').classList.add('fa-bars');
            }

            document.querySelector(this.getAttribute('href')).scrollIntoView({
                behavior: 'smooth'
            });
        });
    });

    // Set minimum date for booking to today
    const dateInput = document.getElementById('booking-date');
    if (dateInput) {
        const today = new Date().toISOString().split('T')[0];
        dateInput.min = today;
    }

    // WhatsApp Form Submission Logic
    const bookingForm = document.getElementById('booking-form');
    if (bookingForm) {
        bookingForm.addEventListener('submit', (e) => {
            e.preventDefault();

            // Collect Form Data
            const name = document.getElementById('patient-name').value;
            const service = document.getElementById('service-type').value;
            const date = document.getElementById('booking-date').value;
            const time = document.getElementById('booking-time').value;
            const notes = document.getElementById('notes').value;

            // Form submission to backend
            const submitBtn = document.querySelector('.btn-submit');
            const originalText = submitBtn.innerHTML;
            submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جاري الإرسال...';
            submitBtn.disabled = true;

            fetch('/api/book', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: name,
                    service: service,
                    date: date,
                    time: time,
                    notes: notes
                })
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    alert('تم استلام حجزك بنجاح! سيتم التواصل معك قريباً لتأكيد الموعد.');
                    bookingForm.reset();
                } else {
                    alert('عذراً، حدث خطأ أثناء إرسال الحجز.');
                }
            })
            .catch(error => {
                console.error('Error submitting booking:', error);
                alert('حدث خطأ في الاتصال بالخادم. حاول مرة أخرى.');
            })
            .finally(() => {
                submitBtn.innerHTML = originalText;
                submitBtn.disabled = false;
            });
        });
    }

    // Chatbot Logic
    const chatbotToggle = document.getElementById('chatbot-toggle');
    const chatbotClose = document.getElementById('chatbot-close');
    const chatbotWindow = document.getElementById('chatbot-window');
    const chatbotInput = document.getElementById('chatbot-input');
    const chatbotSend = document.getElementById('chatbot-send');
    const chatbotMessages = document.getElementById('chatbot-messages');

    if (chatbotToggle && chatbotWindow) {
        // Toggle Open
        chatbotToggle.addEventListener('click', () => {
            chatbotWindow.classList.add('active');
            chatbotWindow.style.display = 'flex';
            chatbotToggle.style.display = 'none';
        });

        // Toggle Close
        chatbotClose.addEventListener('click', () => {
            chatbotWindow.classList.remove('active');
            setTimeout(() => {
                chatbotWindow.style.display = 'none';
                chatbotToggle.style.display = 'flex';
            }, 300);
        });

        const sendChatMessage = async () => {
            const text = chatbotInput.value.trim();
            if (!text) return;

            // Add user message
            const userMsg = document.createElement('div');
            userMsg.className = 'message user-message';
            userMsg.textContent = text;
            chatbotMessages.appendChild(userMsg);
            chatbotInput.value = '';

            // Scroll to bottom
            chatbotMessages.scrollTop = chatbotMessages.scrollHeight;

            // Add temp typing message
            const typingMsg = document.createElement('div');
            typingMsg.className = 'message ai-message';
            typingMsg.innerHTML = '<i class="fa-solid fa-ellipsis fa-fade"></i>';
            chatbotMessages.appendChild(typingMsg);
            chatbotMessages.scrollTop = chatbotMessages.scrollHeight;

            try {
                // Call local backend API
                const response = await fetch('/api/chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ message: text })
                });

                const data = await response.json();
                typingMsg.remove();
                
                const aiMsg = document.createElement('div');
                aiMsg.className = 'message ai-message';
                
                if (response.ok && data.reply) {
                    aiMsg.textContent = data.reply;
                } else if (data.error) {
                    console.error("API Error details:", data.error);
                    aiMsg.innerHTML = `عذراً، هناك مشكلة في التواصل مع الخادم. التفاصيل: <br><code dir="ltr" style="font-size:12px;color:red;">${data.error}</code>`;
                } else {
                    console.error("Unknown response structure:", data);
                    aiMsg.textContent = 'عذراً، حدث خطأ غير معروف ولم أتمكن من صياغة الإجابة الصحيحة.';
                }
                
                chatbotMessages.appendChild(aiMsg);
                chatbotMessages.scrollTop = chatbotMessages.scrollHeight;

            } catch (error) {
                typingMsg.remove();
                console.error("Gemini API Error:", error);
                const errorMsg = document.createElement('div');
                errorMsg.className = 'message ai-message';
                errorMsg.textContent = 'عذراً، لم أتمكن من الاتصال بالخادم حالياً. يرجى المحاولة لاحقاً أو التأكد من إعداد المفتاح.';
                chatbotMessages.appendChild(errorMsg);
                chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
            }
        };

        chatbotSend.addEventListener('click', sendChatMessage);
        chatbotInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') sendChatMessage();
        });
    }

});
