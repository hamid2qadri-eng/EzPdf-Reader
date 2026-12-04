package com.ezwebsol.pdfreader

import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity
import com.ezwebsol.pdfreader.databinding.ActivityLegalBinding

class LegalActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_MODE = "extra_mode"
        const val MODE_PRIVACY = "privacy"
        const val MODE_LICENSE = "license"
    }

    private lateinit var binding: ActivityLegalBinding

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityLegalBinding.inflate(layoutInflater)
        setContentView(binding.root)

        setSupportActionBar(binding.toolbar)
        supportActionBar?.setDisplayHomeAsUpEnabled(true)
        binding.toolbar.setNavigationOnClickListener { finish() }

        val mode = intent.getStringExtra(EXTRA_MODE) ?: MODE_PRIVACY
        if (mode == MODE_LICENSE) {
            supportActionBar?.title = getString(R.string.license_title)
            binding.txtLegalHeading.text = getString(R.string.license_title)
            binding.txtLegalBody.text = getString(R.string.license_body)
        } else {
            supportActionBar?.title = getString(R.string.privacy_policy_title)
            binding.txtLegalHeading.text = getString(R.string.privacy_policy_title)
            binding.txtLegalBody.text = getString(R.string.privacy_policy_body)
        }
    }
}
